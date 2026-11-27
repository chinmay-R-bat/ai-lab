import type { Activity, DemoTrip } from "@/data/demo";
import type { ItineraryActivity } from "@/domain/planning/schemas";
import type { StructuredTripDraft } from "@/services/planning-service";
import { mockAttractions } from "@/data/catalog";

export function structuredTripToDemoTrip(trip: StructuredTripDraft): DemoTrip {
  const startDate = trip.request.startDate;
  const dateLabel = startDate && trip.request.endDate
    ? `${startDate} – ${trip.request.endDate}`
    : `${trip.request.durationDays} days · flexible dates`;
  return {
    id: trip.id,
    destinationId: trip.destination.id,
    title: trip.title,
    dateLabel,
    updatedLabel: "Edited locally",
    travellers: trip.request.travellerCount,
    budget: Number(trip.request.budget.amount),
    currency: trip.request.budget.currency,
    duration: trip.request.durationDays,
    status: "Ready to explore",
    image: trip.destination.image,
    imageAlt: trip.destination.imageAlt,
    activities: trip.activities.map((activity) => structuredActivityToDemoActivity(activity)),
  };
}

export function structuredActivityToDemoActivity(activity: ItineraryActivity): Activity {
  return {
    id: activity.id,
    dayNumber: activity.dayNumber,
    time: activity.startLocal ?? "Flexible",
    title: activity.title,
    place: activity.placeId ?? "Place not resolved",
    category: activity.type === "activity" ? "Mock activity" : activity.type,
    duration: activity.durationMinutes,
    cost: activity.estimatedCost ? Number(activity.estimatedCost.amount) : null,
    note: `${activity.rationale ?? "Synthetic demo activity"} · ${activity.status}`,
  };
}

export function demoActivitiesToStructured(
  previous: ItineraryActivity[],
  activities: Activity[],
): ItineraryActivity[] {
  return activities.map((activity, index) => {
    const existing = previous.find((item) => item.id === activity.id);
    const dayNumber = activity.dayNumber ?? 1;
    const cataloguePlace =
      mockAttractions.find((place) => place.name === activity.place) ??
      mockAttractions.find((place) => place.name === activity.title);
    const placeId = existing?.placeId ?? cataloguePlace?.id ?? null;
    const startLocal = activity.time === "Flexible" ? null : activity.time;
    const endLocal =
      startLocal && /^\d{2}:\d{2}$/.test(startLocal)
        ? addMinutes(startLocal, activity.duration)
        : existing?.endLocal ?? null;
    return {
      id: activity.id,
      dayNumber,
      sequence: index,
      type: existing?.type ?? "activity",
      placeId,
      title: activity.title,
      rationale: activity.note,
      localDate: existing?.localDate ?? null,
      startLocal,
      endLocal,
      timeZone: existing?.timeZone ?? null,
      durationMinutes: activity.duration,
      estimatedCost: existing?.estimatedCost ?? null,
      status: "mock",
      source: "Wayfinder synthetic demo catalog",
    };
  });
}

function addMinutes(time: string, duration: number) {
  const [hours, minutes] = time.split(":").map(Number);
  const total = hours * 60 + minutes + duration;
  const wrapped = total % (24 * 60);
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
}
