"use client";

import { useEffect, useState } from "react";
import type { Activity, DemoTrip } from "@/data/demo";

function isActivity(value: unknown): value is Activity {
  if (!value || typeof value !== "object") return false;
  const activity = value as Partial<Activity>;
  return (
    typeof activity.id === "string" &&
    typeof activity.time === "string" &&
    typeof activity.title === "string" &&
    typeof activity.place === "string" &&
    typeof activity.category === "string" &&
    typeof activity.duration === "number" &&
    (typeof activity.cost === "number" || activity.cost === null) &&
    typeof activity.note === "string"
  );
}

export function useTripActivities(trip: DemoTrip, enabled = true) {
  const key = `wayfinder:itinerary:${trip.id}`;
  const [activities, setActivities] = useState(trip.activities);
  const [storageMessage, setStorageMessage] = useState("");

  useEffect(() => {
    if (!enabled) return;
    try {
      const stored = window.sessionStorage.getItem(key);
      if (stored) {
        const value: unknown = JSON.parse(stored);
        if (!Array.isArray(value) || !value.every(isActivity)) {
          throw new Error("Saved itinerary changes have an unexpected format.");
        }
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Hydrate the tab-local itinerary only after server rendering.
        setActivities(value);
      }
    } catch {
      setStorageMessage(
        "This browser could not read local itinerary changes. The sample itinerary is shown instead.",
      );
    }
  }, [enabled, key, trip.activities]);

  function updateActivities(next: Activity[]) {
    setActivities(next);
    if (!enabled) {
      setStorageMessage("The demo itinerary is not ready to edit yet.");
      return;
    }
    try {
      window.sessionStorage.setItem(key, JSON.stringify(next));
      setStorageMessage("Changes are saved for this browser tab only.");
    } catch {
      setStorageMessage(
        "The change is visible here, but browser session storage could not save it.",
      );
    }
  }

  return { activities, updateActivities, storageMessage };
}
