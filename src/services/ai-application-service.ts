import { z } from "zod";
import {
  applyItineraryPatchOperations,
  ItineraryPatchOperationSchema,
  type ItineraryPatchOperation,
} from "@/domain/planning/patches";
import { mockAttractions } from "@/data/catalog";
import {
  BudgetItemSchema,
  CoordinateSchema,
  ItineraryActivitySchema,
  PlaceSchema,
  TripRequestSchema,
  type ItineraryActivity,
} from "@/domain/planning/schemas";
import type { BudgetStatus } from "@/domain/planning/budget";
import {
  AIRequestSchema,
  AssistantAnswerSchema,
  AssistantChangeProposalSchema,
  ItineraryRecommendationSchema,
  type AIProvider,
  type AIProviderFailure,
  type AIProviderResult,
  type AITripContext,
} from "@/providers/ai/contracts";
import { MockAIProvider } from "@/providers/ai/mock";
import {
  generateStructuredTrip,
  revalidateStructuredTrip,
  type PlanningProviders,
  type StructuredTripDraft,
} from "@/services/planning-service";

const DestinationOverrideSchema = z.strictObject({
  id: z.string().min(1).max(160),
  name: z.string().trim().min(1).max(120),
  country: z.string().trim().min(1).max(100),
  region: z.string().trim().min(1).max(120),
  timezone: z.string().min(1).max(100),
  coordinates: CoordinateSchema,
  interests: z.array(z.string().trim().min(1).max(80)).max(30),
  image: z.string().max(500),
  imageAlt: z.string().max(300),
  durationRange: z.strictObject({
    minimum: z.number().int().min(1).max(366),
    maximum: z.number().int().min(1).max(366),
  }),
  exampleBudget: z.strictObject({
    amount: z.string().max(128),
    currency: z.literal("INR"),
  }),
});

const RevalidationTripSchema = z.strictObject({
  id: z.string().min(1).max(160),
  title: z.string().trim().min(1).max(200),
  request: TripRequestSchema,
  destination: z.strictObject({
    id: z.string().min(1).max(160),
    name: z.string().trim().min(1).max(120),
    country: z.string().trim().min(1).max(100),
    region: z.string().trim().min(1).max(120),
    timezone: z.string().min(1).max(100),
    coordinates: CoordinateSchema,
    interests: z.array(z.string().trim().min(1).max(80)).max(30),
    image: z.string().max(500),
    imageAlt: z.string().max(300),
    durationRange: z.strictObject({
      minimum: z.number().int().min(1).max(366),
      maximum: z.number().int().min(1).max(366),
    }),
    exampleBudget: z.strictObject({
      amount: z.string().max(128),
      currency: z.literal("INR"),
    }),
  }),
  places: z.array(PlaceSchema).max(500),
  activities: z.array(ItineraryActivitySchema).max(2_000),
  budgetItems: z.array(BudgetItemSchema).max(500),
  status: z.enum(["generated", "modified"]),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
  providerStatus: z.strictObject({
    places: z.enum(["live", "mock", "unavailable"]),
    routing: z.enum(["live", "mock", "unavailable"]),
  }),
  providerErrors: z.strictObject({
    places: z.string().max(2_000).optional(),
  }).optional(),
}).superRefine((trip, context) => {
  if (trip.request.destinationId !== trip.destination.id) {
    context.addIssue({
      code: "custom",
      path: ["destination", "id"],
      message: "Trip destination does not match its request.",
    });
  }
  const activityIds = new Set<string>();
  const placeIds = new Set(trip.places.map((place) => place.id));
  for (const [index, activity] of trip.activities.entries()) {
    if (activityIds.has(activity.id)) {
      context.addIssue({
        code: "custom",
        path: ["activities", index, "id"],
        message: "Activity IDs must be unique.",
      });
    }
    activityIds.add(activity.id);
    if (activity.dayNumber > trip.request.durationDays) {
      context.addIssue({
        code: "custom",
        path: ["activities", index, "dayNumber"],
        message: "Activity day is outside the trip duration.",
      });
    }
    if (activity.placeId && !placeIds.has(activity.placeId)) {
      context.addIssue({
        code: "custom",
        path: ["activities", index, "placeId"],
        message: "Activity references a place missing from the trip snapshot.",
      });
    }
  }
});

export type RevalidationTrip = z.infer<typeof RevalidationTripSchema>;

export type ItineraryProposalData = {
  summary: string;
  generationMode: "mock_ai" | "live_ai" | "deterministic_fallback";
  trip: StructuredTripDraft;
};

export type AssistantProposalData = {
  summary: string;
  operations: ItineraryPatchOperation[];
  preview: {
    activitiesBefore: number;
    activitiesAfter: number;
    budgetStatus: BudgetStatus | "incomplete";
    feasibilityStatus: StructuredTripDraft["feasibility"]["status"];
    canApply: boolean;
    blockingIssues: string[];
  };
};

export class AIApplicationService {
  constructor(
    private readonly aiProvider: AIProvider,
    private readonly planningProviders: PlanningProviders,
    private readonly fallbackProvider: AIProvider = new MockAIProvider(),
  ) {}

  async generateItineraryProposal(input: {
    request: unknown;
    destinationOverride?: unknown;
  }): Promise<AIProviderResult<ItineraryProposalData>> {
    const request = TripRequestSchema.safeParse(input.request);
    if (!request.success) {
      return unavailable("invalid_request", "The trip request is invalid.");
    }
    const destinationOverride = input.destinationOverride === undefined
      ? undefined
      : DestinationOverrideSchema.safeParse(input.destinationOverride);
    if (destinationOverride && !destinationOverride.success) {
      return unavailable("invalid_request", "The destination details are invalid.");
    }
    if (
      destinationOverride &&
      destinationOverride.data.id !== request.data.destinationId
    ) {
      return unavailable("invalid_request", "Destination details do not match the trip request.");
    }

    let trip: StructuredTripDraft;
    try {
      trip = await generateStructuredTrip({
        request: request.data,
        providers: this.planningProviders,
        ...(destinationOverride
          ? { destinationOverride: destinationOverride.data }
          : {}),
      });
    } catch (error) {
      return unavailable(
        "invalid_request",
        error instanceof Error ? error.message : "The itinerary could not be generated.",
      );
    }

    const narrative = await this.aiProvider.generateStructured({
      task: "recommend_places",
      context: contextFromTrip(trip, candidatePlacesFromTrip(trip)),
      schemaName: "itinerary_narrative",
      outputSchema: ItineraryRecommendationSchema,
    });
    if (narrative.status !== "success") {
      return deterministicItineraryFallback(trip, narrative);
    }

    const candidates = candidatePlacesFromTrip(trip);
    const resolved = resolveItinerarySelections(
      narrative.data.selections,
      candidates,
      request.data.durationDays,
      request.data.pace,
    );
    if (!resolved.success) {
      return deterministicItineraryFallback(trip, {
        status: "unavailable",
        code: "invalid_response",
        message: resolved.message,
      });
    }

    const activities = buildSelectedActivities(trip, resolved.selections);
    const recalculatedTrip = revalidateStructuredTrip(
      trip,
      activities,
      this.planningProviders,
    );
    recalculatedTrip.status = "generated";
    return {
      status: "success",
      provider: narrative.provider,
      model: narrative.model,
      ...(narrative.downstreamProvider
        ? { downstreamProvider: narrative.downstreamProvider }
        : {}),
      data: {
        summary: `The recommendation selected ${resolved.selections.length} provider-supplied attraction candidates. Route ordering, timing, budget and feasibility were recalculated by Wayfinder.`,
        generationMode: narrative.provider === "openrouter" ? "live_ai" : "mock_ai",
        trip: recalculatedTrip,
      },
    };
  }

  async answerAssistant(input: {
    context: unknown;
    question: string;
  }): Promise<AIProviderResult<z.infer<typeof AssistantAnswerSchema>>> {
    const request = AIRequestSchema.safeParse({
      task: "explain_itinerary",
      context: input.context,
      question: input.question,
    });
    if (!request.success) {
      return unavailable("invalid_request", "The assistant request is invalid.");
    }
    const result = await this.aiProvider.generateStructured({
      ...request.data,
      schemaName: "assistant_answer",
      outputSchema: AssistantAnswerSchema,
    });
    if (result.status === "success") return withProposalIntent(result, input.question);
    const fallback = await this.fallbackProvider.generateStructured({
      ...request.data,
      schemaName: "assistant_answer",
      outputSchema: AssistantAnswerSchema,
    });
    return fallback.status === "success"
      ? withProposalIntent(
          { ...fallback, fallbackFrom: toFailure(result) },
          input.question,
        )
      : result;
  }

  async proposeAssistantChanges(input: {
    trip: unknown;
    question: string;
  }): Promise<AIProviderResult<AssistantProposalData>> {
    const trip = RevalidationTripSchema.safeParse(input.trip);
    if (!trip.success) {
      return unavailable("invalid_request", "The trip snapshot is invalid.");
    }
    const request = AIRequestSchema.safeParse({
      task: "suggest_alternatives",
      context: contextFromTrip(trip.data),
      question: input.question,
    });
    if (!request.success) {
      return unavailable("invalid_request", "The assistant request is invalid.");
    }

    const proposalRequest = {
      ...request.data,
      schemaName: "assistant_change_proposal",
      outputSchema: AssistantChangeProposalSchema,
    };
    const primaryProposal = await this.aiProvider.generateStructured(proposalRequest);
    const proposalFallback = primaryProposal.status === "unavailable"
      ? await this.fallbackProvider.generateStructured(proposalRequest)
      : primaryProposal;
    const proposal = proposalFallback.status === "success"
      ? proposalFallback
      : primaryProposal;
    if (proposal.status !== "success") return proposal;

    const operations = resolveOperations(
      proposal.data.operations,
      trip.data,
    );
    if (!operations.success) {
      return unavailable("invalid_response", operations.message);
    }
    const preview = calculateUpdatedTrip(
      trip.data,
      operations.data,
      this.planningProviders,
    );
    if (!preview.success) {
      return unavailable("invalid_request", preview.message);
    }
    if (operations.data.length === 0) {
      preview.blockingIssues.push("No itinerary changes were proposed.");
    }
    return {
      status: "success",
      provider: proposal.provider,
      model: proposal.model,
      ...(proposal.downstreamProvider
        ? { downstreamProvider: proposal.downstreamProvider }
        : {}),
      data: {
        summary: proposal.data.summary,
        operations: operations.data,
        preview: {
          activitiesBefore: trip.data.activities.length,
          activitiesAfter: preview.trip.activities.length,
          budgetStatus: preview.trip.budget?.status ?? "incomplete",
          feasibilityStatus: preview.trip.feasibility.status,
          canApply: preview.blockingIssues.length === 0,
          blockingIssues: preview.blockingIssues,
        },
      },
      ...(primaryProposal.status === "unavailable"
        ? { fallbackFrom: toFailure(primaryProposal) }
        : {}),
    };
  }

  applyAssistantChanges(input: {
    trip: unknown;
    operations: unknown;
  }): AIProviderResult<{ trip: StructuredTripDraft }> {
    const trip = RevalidationTripSchema.safeParse(input.trip);
    const operations = z.array(ItineraryPatchOperationSchema).max(20).safeParse(input.operations);
    if (!trip.success || !operations.success) {
      return unavailable("invalid_request", "The proposal or trip snapshot is invalid.");
    }
    if (operations.data.length === 0) {
      return unavailable("invalid_request", "The proposal contains no itinerary changes.");
    }

    const referencesAreValid = validatePatchReferences(
      trip.data,
      operations.data,
    );
    if (!referencesAreValid) {
      return unavailable("invalid_request", "The proposal references itinerary data that has changed.");
    }

    const calculated = calculateUpdatedTrip(
      trip.data,
      operations.data,
      this.planningProviders,
    );
    if (!calculated.success) {
      return unavailable("invalid_request", calculated.message);
    }
    if (calculated.blockingIssues.length > 0) {
      return unavailable(
        "invalid_request",
        `The proposed edit does not pass schedule and budget validation. ${calculated.blockingIssues.join(" ")}`,
      );
    }
    return {
      status: "success",
      provider: "mock",
      model: "wayfinder/deterministic-validation",
      data: { trip: calculated.trip },
    };
  }
}

function calculateUpdatedTrip(
  trip: RevalidationTrip,
  operations: ItineraryPatchOperation[],
  providers: PlanningProviders,
):
  | { success: true; trip: StructuredTripDraft; blockingIssues: string[] }
  | { success: false; message: string } {
  let activities: ItineraryActivity[];
  try {
    activities = applyItineraryPatchOperations(
      trip.activities,
      operations,
      (placeId) => trip.places.find((place) => place.id === placeId) ?? null,
    );
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : "The proposed edit could not be applied.",
    };
  }

  const updated = revalidateStructuredTrip(trip, activities, providers);
  const blockingIssues: string[] = [];
  if (activities.length === 0) {
    return { success: false, message: "A proposal must retain at least one itinerary activity." };
  }
  if (new Set(activities.map((activity) => activity.id)).size !== activities.length) {
    return { success: false, message: "The proposed edit would create duplicate activity IDs." };
  }
  if (updated.budget?.status === "over_budget") {
    blockingIssues.push("The proposal exceeds the trip's hard budget limit.");
  }
  if (updated.feasibility.status === "infeasible") {
    blockingIssues.push(
      ...updated.feasibility.warnings
        .filter((warning) => warning.severity === "error")
        .map((warning) => warning.message),
    );
  }
  return { success: true, trip: updated, blockingIssues: blockingIssues.slice(0, 100) };
}

function contextFromTrip(
  trip: Pick<RevalidationTrip, "destination" | "request" | "places" | "activities">,
  candidates = candidatePlacesFromTrip(trip),
): AITripContext {
  const placeKeys = new Map(candidates.map((place, index) => [place.id, `place-${index}`]));
  return {
    destination: {
      city: trip.destination.name.slice(0, 100),
      country: trip.destination.country.slice(0, 100),
    },
    durationDays: trip.request.durationDays,
    pace: trip.request.pace,
    interests: trip.request.interests.slice(0, 12),
    candidatePlaces: candidates.map((place, index) => ({
      key: `place-${index}`,
      name: place.name.slice(0, 120),
      category: place.category.slice(0, 60),
    })),
    activities: trip.activities.slice(0, 200).map((activity, index) => ({
      key: `activity-${index}`,
      dayNumber: activity.dayNumber,
      sequence: activity.sequence,
      title: activity.title.slice(0, 120),
      durationMinutes: activity.durationMinutes,
      ...(activity.placeId && placeKeys.has(activity.placeId)
        ? { placeKey: placeKeys.get(activity.placeId) }
        : {}),
    })),
  };
}

function candidatePlacesFromTrip(
  trip: Pick<RevalidationTrip, "request" | "places">,
) {
  const interests = trip.request.interests.map((interest) => interest.toLowerCase());
  const avoided = trip.request.avoid.map((term) => term.trim().toLowerCase()).filter(Boolean);
  return trip.places
    .filter((place) => place.coordinates !== null && place.status !== "unavailable")
    .filter((place) => !avoided.some((term) =>
      `${place.name} ${place.category}`.toLowerCase().includes(term),
    ))
    .sort((left, right) => {
      const score = (name: string, category: string) =>
        interests.filter((interest) =>
          `${name} ${category}`.toLowerCase().includes(interest),
        ).length;
      const fullScore = (place: RevalidationTrip["places"][number]) =>
        score(place.name, place.category) +
        (mockAttractions.find((item) => item.id === place.id)?.interests ?? [])
          .filter((interest) => interests.includes(interest.toLowerCase()))
          .length;
      return fullScore(right) - fullScore(left) ||
        left.name.localeCompare(right.name);
    })
    .slice(0, 40);
}

function resolveItinerarySelections(
  selections:   z.infer<typeof ItineraryRecommendationSchema>["selections"],
  candidates: RevalidationTrip["places"],
  durationDays: number,
  pace: RevalidationTrip["request"]["pace"],
):
  | { success: true; selections: Array<{
      place: RevalidationTrip["places"][number];
      dayNumber: number;
      sequence: number;
    }> }
  | { success: false; message: string } {
  if (selections.length === 0) {
    return { success: false, message: "The AI did not select any available attractions." };
  }
  const candidateByKey = new Map(candidates.map((place, index) => [`place-${index}`, place]));
  const selectedIds = new Set<string>();
  const daySequences = new Map<number, Set<number>>();
  const resolved: Array<{
    place: RevalidationTrip["places"][number];
    dayNumber: number;
    sequence: number;
  }> = [];
  const maxPerDay = pace === "relaxed" ? 2 : pace === "packed" ? 4 : 3;
  for (const selection of selections) {
    const place = candidateByKey.get(selection.placeKey);
    if (!place) {
      return { success: false, message: "The AI recommendation referenced an unknown attraction candidate." };
    }
    if (selection.dayNumber > durationDays) {
      return { success: false, message: "The AI recommendation assigned an attraction outside the trip duration." };
    }
    if (selection.sequence >= maxPerDay) {
      return { success: false, message: "The AI recommendation exceeded the daily activity limit." };
    }
    if (selectedIds.has(place.id)) {
      return { success: false, message: "The AI recommendation selected an attraction more than once." };
    }
    const sequences = daySequences.get(selection.dayNumber) ?? new Set<number>();
    if (sequences.has(selection.sequence)) {
      return { success: false, message: "The AI recommendation assigned duplicate activity order values." };
    }
    selectedIds.add(place.id);
    sequences.add(selection.sequence);
    daySequences.set(selection.dayNumber, sequences);
    resolved.push({
      place,
      dayNumber: selection.dayNumber,
      sequence: selection.sequence,
    });
  }
  return { success: true, selections: resolved };
}

function buildSelectedActivities(
  trip: StructuredTripDraft,
  selections: Array<{
    place: RevalidationTrip["places"][number];
    dayNumber: number;
    sequence: number;
  }>,
): ItineraryActivity[] {
  const nextStartByDay = new Map<number, number>();
  const nextSequenceByDay = new Map<number, number>();
  return [...selections]
    .sort((left, right) =>
      left.dayNumber - right.dayNumber || left.sequence - right.sequence,
    )
    .map((selection, index) => {
      const { place, dayNumber } = selection;
      const existing = trip.activities.find((activity) => activity.placeId === place.id);
      const catalog = mockAttractions.find((activity) => activity.id === place.id);
      const durationMinutes = existing?.durationMinutes ?? catalog?.durationMinutes ?? 75;
      const localDate = trip.request.startDate
        ? addLocalDate(trip.request.startDate, dayNumber - 1)
        : null;
      const startMinute = nextStartByDay.get(dayNumber) ?? 9 * 60;
      const nextMinute = startMinute + durationMinutes + 30;
      nextStartByDay.set(dayNumber, nextMinute);
      const sequence = nextSequenceByDay.get(dayNumber) ?? 0;
      nextSequenceByDay.set(dayNumber, sequence + 1);
      const startLocal = localDate ? minutesToLocalTime(startMinute) : null;
      const endLocal = localDate ? minutesToLocalTime(startMinute + durationMinutes) : null;
      const matchingInterest = trip.request.interests.find((interest) =>
        `${place.name} ${place.category}`.toLowerCase().includes(interest.toLowerCase()) ||
        (mockAttractions.find((item) => item.id === place.id)?.interests ?? [])
          .some((item) => item.toLowerCase() === interest.toLowerCase()),
      );
      const rationale = matchingInterest
        ? `Selected because its supplied name or category matches your interest in ${matchingInterest}.`
        : `Selected from the supplied ${place.category} candidate data. Opening hours and prices are not verified.`;
      return ItineraryActivitySchema.parse({
        id: `ai-activity-${dayNumber}-${index}`,
        dayNumber,
        sequence,
        type: "activity",
        placeId: place.id,
        title: place.name,
        rationale,
        localDate,
        startLocal,
        endLocal,
        timeZone: localDate ? trip.request.destinationTimeZone : null,
        durationMinutes,
        estimatedCost: place.knownCost ?? existing?.estimatedCost ?? null,
        status: place.status,
        source: place.source ?? place.provider,
        ...(place.sourceUrl ? { sourceUrl: place.sourceUrl } : {}),
        ...(place.fetchedAt ? { fetchedAt: place.fetchedAt } : {}),
      });
    });
}

function deterministicItineraryFallback(
  trip: StructuredTripDraft,
  failure: Extract<AIProviderResult<never>, { status: "unavailable" }>,
): AIProviderResult<ItineraryProposalData> {
  return {
    status: "success",
    provider: "mock",
    model: "wayfinder/deterministic-planner",
    fallbackFrom: toFailure(failure),
    data: {
      summary: "AI recommendations were unavailable. This deterministic itinerary uses available planning data and is not a live AI response.",
      generationMode: "deterministic_fallback",
      trip,
    },
  };
}

function toFailure(
  result: Extract<AIProviderResult<never>, { status: "unavailable" }>,
): AIProviderFailure {
  return {
    code: result.code,
    message: result.message.slice(0, 500),
    ...(result.upstreamHttpStatus === undefined
      ? {}
      : { upstreamHttpStatus: result.upstreamHttpStatus }),
  };
}

function withProposalIntent<T extends z.infer<typeof AssistantAnswerSchema>>(
  result: Extract<AIProviderResult<T>, { status: "success" }>,
  question: string,
): Extract<AIProviderResult<T>, { status: "success" }> {
  return {
    ...result,
    data: {
      ...result.data,
      proposalAvailable: result.data.proposalAvailable || hasProposalIntent(question),
    },
  };
}

function hasProposalIntent(question: string) {
  return /\b(add|remove|replace|swap|move|reorder|change|edit|adjust|shorten|lengthen|relax|less|fewer|reduce|cheaper|alternative|instead|suggest|include|skip|drop)\b/i.test(question);
}

function addLocalDate(startDate: string, offset: number) {
  const date = new Date(`${startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function minutesToLocalTime(minutes: number) {
  if (minutes < 0 || minutes >= 24 * 60) return null;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function resolveOperations(
  input: z.infer<typeof AssistantChangeProposalSchema>["operations"],
  trip: RevalidationTrip,
):
  | { success: true; data: ItineraryPatchOperation[] }
  | { success: false; message: string } {
  const activityIds = trip.activities.slice(0, 200).map((activity) => activity.id);
  const candidates = candidatePlacesFromTrip(trip);
  const placeIds = candidates.map((place) => place.id);
  const operations: ItineraryPatchOperation[] = [];

  for (const operation of input) {
    switch (operation.type) {
      case "add_item": {
        const placeId = placeIds[Number(operation.placeKey.slice("place-".length))];
        if (!placeId || operation.dayNumber > trip.request.durationDays) {
          return { success: false, message: "The mock AI proposal references a place or trip day that is unavailable." };
        }
        operations.push({ type: "add_item", placeId, dayNumber: operation.dayNumber });
        break;
      }
      case "replace_item": {
        const activityId = activityIds[Number(operation.activityKey.slice("activity-".length))];
        const placeId = placeIds[Number(operation.placeKey.slice("place-".length))];
        if (!activityId || !placeId) {
          return { success: false, message: "The mock AI proposal references itinerary data that is unavailable." };
        }
        operations.push({ type: "replace_item", activityId, placeId });
        break;
      }
      default: {
        const activityId = activityIds[Number(operation.activityKey.slice("activity-".length))];
        if (!activityId) {
          return { success: false, message: "The mock AI proposal references an activity that is unavailable." };
        }
        if (operation.type === "remove_item") operations.push({ type: "remove_item", activityId });
        if (operation.type === "move_item") {
          operations.push({ type: "move_item", activityId, direction: operation.direction });
        }
        if (operation.type === "update_duration") {
          operations.push({
            type: "update_duration",
            activityId,
            durationMinutes: operation.durationMinutes,
          });
        }
        if (operation.type === "update_time") {
          operations.push({ type: "update_time", activityId, startLocal: operation.startLocal });
        }
      }
    }
  }

  return { success: true, data: operations };
}

function validatePatchReferences(
  trip: RevalidationTrip,
  operations: ItineraryPatchOperation[],
) {
  for (const operation of operations) {
    if (
      "activityId" in operation &&
      !trip.activities.some((activity) => activity.id === operation.activityId)
    ) {
      return false;
    }
    if (
      "placeId" in operation &&
      !trip.places.some((place) => place.id === operation.placeId)
    ) {
      return false;
    }
    if (
      operation.type === "add_item" &&
      operation.dayNumber > trip.request.durationDays
    ) {
      return false;
    }
  }
  return true;
}

function unavailable(
  code: Extract<AIProviderResult<never>, { status: "unavailable" }>["code"],
  message: string,
): AIProviderResult<never> {
  return {
    status: "unavailable",
    code,
    message: message.length > 500 ? `${message.slice(0, 497)}...` : message,
  };
}
