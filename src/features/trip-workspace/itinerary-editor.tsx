"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Clock3,
  Minus,
  Plus,
  Undo2,
  Utensils,
} from "lucide-react";
import type { Activity } from "@/data/demo";
import { formatINR } from "@/data/demo";
import { DemoNote } from "@/components/shared/demo-note";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { mockAttractions } from "@/data/catalog";
import type { TransportLeg } from "@/domain/planning/schemas";

const ideas: Omit<Activity, "id">[] = [
  {
    time: "15:30",
    title: "Leave space for an unplanned wander",
    place: "Near the day's last stop",
    category: "Free time",
    duration: 60,
    cost: null,
    note: "A flexible demo activity; no route or venue details are attached.",
  },
  {
    time: "12:00",
    title: "Pause for a neighbourhood lunch",
    place: "A local café area",
    category: "Food",
    duration: 75,
    cost: null,
    note: "A meal break suggestion; no restaurant or availability is implied.",
  },
  {
    time: "16:00",
    title: "Browse a local gallery quarter",
    place: "City centre",
    category: "Art",
    duration: 75,
    cost: null,
    note: "A flexible neighbourhood idea; entry details are not verified.",
  },
];

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours === 0) return `${remainder} min`;
  if (remainder === 0) return `${hours} hr`;
  return `${hours} hr ${remainder} min`;
}

export function ItineraryEditor({
  activities,
  onChange,
  transportLegs,
  destinationId,
  disabled = false,
}: {
  activities: Activity[];
  onChange: (activities: Activity[]) => void;
  transportLegs?: TransportLeg[];
  destinationId?: string;
  disabled?: boolean;
}) {
  const [removed, setRemoved] = useState<{ activity: Activity; index: number } | null>(
    null,
  );
  const [message, setMessage] = useState("");
  const [nextIdea, setNextIdea] = useState(0);

  function moveActivity(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= activities.length) return;
    const next = [...activities];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
    setMessage("Activity order updated in this demo.");
  }

  function changeDuration(index: number, amount: -15 | 15) {
    const next = activities.map((activity, current) =>
      current === index
        ? { ...activity, duration: Math.max(15, activity.duration + amount) }
        : activity,
    );
    onChange(next);
    setMessage("Visit duration updated. Route timing is not recalculated in Phase 1.");
  }

  function removeActivity(index: number) {
    setRemoved({ activity: activities[index], index });
    onChange(activities.filter((_, current) => current !== index));
    setMessage("Activity removed. You can undo this change.");
  }

  function undoRemove() {
    if (!removed) return;
    const next = [...activities];
    next.splice(Math.min(removed.index, next.length), 0, removed.activity);
    onChange(next);
    setRemoved(null);
    setMessage("Activity restored.");
  }

  function addActivity() {
    const idea = ideas[nextIdea % ideas.length];
    const activity: Activity = {
      ...idea,
      id: `local-${Date.now()}`,
    };
    onChange([...activities, activity]);
    setNextIdea((current) => current + 1);
    setMessage("A demo activity was added. Visit details and costs are not verified.");
  }

  function replaceActivity(index: number) {
    const catalogue = mockAttractions.filter(
      (place) => !destinationId || place.destinationId === destinationId,
    );
    if (catalogue.length === 0) return;
    const current = activities[index];
    const currentIndex = catalogue.findIndex((place) => place.name === current.place);
    const replacement = catalogue[(currentIndex + 1 + catalogue.length) % catalogue.length];
    const next = activities.map((activity, currentIndexValue) =>
      currentIndexValue === index
        ? {
            ...activity,
            id: `replacement-${activity.id}-${Date.now()}`,
            title: replacement.name,
            place: replacement.name,
            category: replacement.category,
            duration: replacement.durationMinutes,
            cost: null,
            note: "Replacement selected from the synthetic Wayfinder catalog.",
          }
        : activity,
    );
    onChange(next);
    setMessage("Activity replaced. Routes, time and budget are recalculated.");
  }

  return (
    <section aria-labelledby="itinerary-heading" aria-busy={disabled}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="itinerary-heading" className="font-serif text-2xl">
            A day to make your own
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            A local sample sequence. Times and durations are mock suggestions.
          </p>
        </div>
        <DemoNote>Sample schedule</DemoNote>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-surface-muted p-4">
        <div>
          <p className="text-sm font-semibold">Day 1</p>
          <p className="mt-1 text-xs text-text-muted">Flexible timing · local time not resolved</p>
        </div>
        <Button type="button" variant="outline" disabled={disabled} onClick={addActivity}>
          <Plus aria-hidden="true" className="size-4" />
          Add a stop
        </Button>
      </div>

      {activities.length > 0 ? (
        <>
        {transportLegs && transportLegs.length > 0 ? (
          <p className="mt-5 rounded-xl bg-surface-muted px-4 py-3 text-xs text-text-muted">
            {transportLegs.length} mock route {transportLegs.length === 1 ? "leg" : "legs"} included; durations are synthetic and never presented as optimal or live.
          </p>
        ) : null}
        <ol className="mt-5 space-y-3">
          {activities.map((activity, index) => (
            <li
              key={activity.id}
              className="relative grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-[76px_minmax(0,1fr)_auto] sm:gap-4 sm:p-5"
            >
              <div className="flex items-start gap-2 text-sm font-semibold tabular-nums text-primary sm:flex-col sm:gap-1">
                <span>{activity.time}</span>
                <span className="hidden text-xs font-normal text-text-muted sm:block">
                  Local time
                </span>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-balance font-semibold">{activity.title}</h3>
                  <Badge>{activity.category}</Badge>
                </div>
                <p className="mt-1 text-sm text-text-muted">{activity.place}</p>
                <p className="mt-2 text-sm leading-6 text-text-muted">
                  {activity.note}
                </p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 aria-hidden="true" className="size-3.5" />
                    {formatDuration(activity.duration)} · mock duration
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Utensils aria-hidden="true" className="size-3.5" />
                    {activity.cost === null
                      ? "Cost not estimated"
                      : activity.cost === 0
                        ? "No cost listed"
                        : `${formatINR(activity.cost)} · mock`}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 sm:justify-end sm:self-start">
                <button
                  type="button"
                  aria-label={`Move ${activity.title} up`}
                  disabled={disabled || index === 0}
                  onClick={() => moveActivity(index, -1)}
                  className="inline-flex size-10 items-center justify-center rounded-lg border border-border text-text-muted hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowUp aria-hidden="true" className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${activity.title} down`}
                  disabled={disabled || index === activities.length - 1}
                  onClick={() => moveActivity(index, 1)}
                  className="inline-flex size-10 items-center justify-center rounded-lg border border-border text-text-muted hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowDown aria-hidden="true" className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Shorten ${activity.title} by 15 minutes`}
                  disabled={disabled}
                  onClick={() => changeDuration(index, -15)}
                  className="inline-flex size-10 items-center justify-center rounded-lg border border-border text-text-muted hover:text-primary"
                >
                  <Minus aria-hidden="true" className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Extend ${activity.title} by 15 minutes`}
                  disabled={disabled}
                  onClick={() => changeDuration(index, 15)}
                  className="inline-flex size-10 items-center justify-center rounded-lg border border-border text-text-muted hover:text-primary"
                >
                  <Plus aria-hidden="true" className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${activity.title}`}
                  disabled={disabled}
                  onClick={() => removeActivity(index)}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg px-2 text-xs font-semibold text-danger hover:bg-danger/5"
                >
                  Remove
                </button>
                <button
                  type="button"
                  aria-label={`Replace ${activity.title}`}
                  disabled={disabled}
                  onClick={() => replaceActivity(index)}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg px-2 text-xs font-semibold text-primary hover:bg-primary/5"
                >
                  Replace
                </button>
              </div>
            </li>
          ))}
        </ol>
        </>
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
          <h3 className="font-serif text-xl">A little space is a good start.</h3>
          <p className="mt-2 text-sm text-text-muted">
            Add an optional demo activity when you are ready.
          </p>
          <Button type="button" variant="outline" disabled={disabled} className="mt-4" onClick={addActivity}>
            <Plus aria-hidden="true" className="size-4" />
            Add a sample stop
          </Button>
        </div>
      )}

      {removed ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
          <p className="text-sm text-text-muted">
            Removed <span className="font-semibold text-foreground">{removed.activity.title}</span>
          </p>
          <Button type="button" variant="quiet" disabled={disabled} onClick={undoRemove}>
            <Undo2 aria-hidden="true" className="size-4" />
            Undo
          </Button>
        </div>
      ) : null}

      {message ? (
        <p role="status" className="mt-4 text-sm text-text-muted">
          {message}
        </p>
      ) : null}
    </section>
  );
}
