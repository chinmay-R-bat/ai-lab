import { z } from "zod";
import {
  ItineraryActivitySchema,
  type ItineraryActivity,
  type Place,
} from "@/domain/planning/schemas";

export const ItineraryPatchOperationSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("add_item"),
    placeId: z.string().min(1),
    dayNumber: z.number().int().positive(),
  }),
  z.strictObject({
    type: z.literal("remove_item"),
    activityId: z.string().min(1),
  }),
  z.strictObject({
    type: z.literal("replace_item"),
    activityId: z.string().min(1),
    placeId: z.string().min(1),
  }),
  z.strictObject({
    type: z.literal("move_item"),
    activityId: z.string().min(1),
    direction: z.enum(["up", "down"]),
  }),
  z.strictObject({
    type: z.literal("update_duration"),
    activityId: z.string().min(1),
    durationMinutes: z.number().int().positive().max(1440),
  }),
  z.strictObject({
    type: z.literal("update_time"),
    activityId: z.string().min(1),
    startLocal: z.string().regex(/^\d{2}:\d{2}$/),
  }),
]);

export type ItineraryPatchOperation = z.infer<typeof ItineraryPatchOperationSchema>;

export function applyItineraryPatchOperations(
  activities: ItineraryActivity[],
  operations: ItineraryPatchOperation[],
  placeLookup: (placeId: string) => Place | null,
): ItineraryActivity[] {
  let next = activities.map((activity) => ({ ...activity }));

  for (const operation of operations) {
    switch (operation.type) {
      case "remove_item": {
        requireActivity(next, operation.activityId);
        next = next.filter((activity) => activity.id !== operation.activityId);
        break;
      }
      case "move_item": {
        const activity = requireActivity(next, operation.activityId);
        const dayActivities = next
          .filter((item) => item.dayNumber === activity.dayNumber)
          .sort((left, right) => left.sequence - right.sequence);
        const index = dayActivities.findIndex((item) => item.id === activity.id);
        const target = operation.direction === "up" ? index - 1 : index + 1;
        if (target < 0 || target >= dayActivities.length) {
          throw new Error("The activity cannot be moved further in that direction.");
        }
        const currentIndex = next.findIndex((item) => item.id === activity.id);
        const targetIndex = next.findIndex((item) => item.id === dayActivities[target].id);
        [next[currentIndex], next[targetIndex]] = [next[targetIndex], next[currentIndex]];
        break;
      }
      case "update_duration":
        requireActivity(next, operation.activityId);
        next = next.map((activity) => {
          if (activity.id !== operation.activityId) return activity;
          const endLocal = activity.startLocal
            ? addLocalMinutes(activity.startLocal, operation.durationMinutes)
            : null;
          if (activity.startLocal && !endLocal) {
            throw new Error("The updated duration would cross the local day boundary.");
          }
          return ItineraryActivitySchema.parse({
            ...activity,
            durationMinutes: operation.durationMinutes,
            endLocal,
          });
        });
        break;
      case "update_time":
        requireActivity(next, operation.activityId);
        next = next.map((activity) => {
          if (activity.id !== operation.activityId) return activity;
          if (!activity.localDate || !activity.timeZone) {
            throw new Error("An activity without a date and time zone cannot be rescheduled.");
          }
          const endLocal = addLocalMinutes(operation.startLocal, activity.durationMinutes);
          if (!endLocal) {
            throw new Error("The updated start time and duration cross the local day boundary.");
          }
          return ItineraryActivitySchema.parse({
            ...activity,
            startLocal: operation.startLocal,
            endLocal,
          });
        });
        break;
      case "replace_item": {
        const activity = requireActivity(next, operation.activityId);
        const place = placeLookup(operation.placeId);
        if (!place) throw new Error("The requested replacement place is unavailable.");
        next = next.map((item) =>
          item.id === activity.id
            ? ItineraryActivitySchema.parse({
                ...item,
                type: "activity",
                placeId: place.id,
                title: place.name,
                estimatedCost: place.knownCost ?? null,
                status: place.status,
                source: place.source ?? place.provider,
                ...(place.sourceUrl ? { sourceUrl: place.sourceUrl } : {}),
              })
            : item,
        );
        break;
      }
      case "add_item": {
        const place = placeLookup(operation.placeId);
        if (!place) throw new Error("The requested place is unavailable.");
        const dayActivities = next
          .filter((activity) => activity.dayNumber === operation.dayNumber)
          .sort((left, right) => left.sequence - right.sequence);
        const template = dayActivities.at(-1);
        if (!template) {
          throw new Error("Cannot add an activity to a day with no schedule context.");
        }
        const startLocal = template.endLocal
          ? addLocalMinutes(template.endLocal, 15)
          : null;
        const endLocal = startLocal
          ? addLocalMinutes(startLocal, 60)
          : null;
        if (template.endLocal && (!startLocal || !endLocal)) {
          throw new Error("The new activity would cross the local day boundary.");
        }
        const id = createActivityId(operation.dayNumber, place.id, next.length);
        next.push(
          ItineraryActivitySchema.parse({
            id,
            dayNumber: operation.dayNumber,
            sequence: dayActivities.length,
            type: "activity",
            placeId: place.id,
            title: place.name,
            rationale: "Added from a user-approved AI proposal.",
            localDate: startLocal ? template.localDate : null,
            startLocal,
            endLocal,
            timeZone: startLocal ? template.timeZone : null,
            durationMinutes: 60,
            estimatedCost: place.knownCost ?? null,
            status: place.status,
            source: place.source ?? place.provider,
            ...(place.sourceUrl ? { sourceUrl: place.sourceUrl } : {}),
          }),
        );
        break;
      }
    }
  }

  return normalizeSequences(next);
}

function requireActivity(activities: ItineraryActivity[], id: string) {
  const activity = activities.find((item) => item.id === id);
  if (!activity) throw new Error("The requested activity is no longer in this itinerary.");
  return activity;
}

function addLocalMinutes(value: string, durationMinutes: number) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  const total = Number(match[1]) * 60 + Number(match[2]) + durationMinutes;
  if (total >= 24 * 60) return null;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function normalizeSequences(activities: ItineraryActivity[]) {
  const next = activities.map((activity) => ({ ...activity }));
  const days = new Set(next.map((activity) => activity.dayNumber));
  for (const dayNumber of days) {
    next
      .filter((activity) => activity.dayNumber === dayNumber)
      .sort((left, right) => left.sequence - right.sequence)
      .forEach((activity, index) => {
        const current = next.find((item) => item.id === activity.id);
        if (current) current.sequence = index;
      });
  }
  return next;
}

function createActivityId(dayNumber: number, placeId: string, count: number) {
  let hash = 0;
  for (const character of placeId) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return `assistant-${dayNumber}-${hash.toString(36)}-${count}`;
}
