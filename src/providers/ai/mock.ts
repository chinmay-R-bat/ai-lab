import {
  AssistantAnswerSchema,
  AssistantChangeProposalSchema,
  ItineraryRecommendationSchema,
  type AITripContext,
  type AIProvider,
  type AIProviderResult,
  type StructuredAIRequest,
} from "@/providers/ai/contracts";

export class MockAIProvider implements AIProvider {
  async generateStructured<T>(
    request: StructuredAIRequest<T>,
  ): Promise<AIProviderResult<T>> {
    let output: unknown;
    switch (request.task) {
      case "recommend_places":
        output = ItineraryRecommendationSchema.parse({
          selections: mockItinerarySelections(request.context),
        });
        break;
      case "explain_itinerary":
        output = AssistantAnswerSchema.parse({
          message: mockAssistantMessage(request.question ?? ""),
          proposalAvailable: hasChangeIntent(request.question ?? "") &&
            (request.context.activities?.length ?? 0) > 1,
        });
        break;
      case "suggest_alternatives":
        output = mockChangeProposal(
          request.question ?? "",
          request.context.activities ?? [],
          request.context.candidatePlaces ?? [],
        );
        break;
    }

    const parsed = request.outputSchema.safeParse(output);
    if (!parsed.success) {
      return {
        status: "unavailable",
        code: "invalid_response",
        message: "The mock AI response did not match the requested schema.",
      };
    }
    return {
      status: "success",
      data: parsed.data,
      provider: "mock",
      model: "wayfinder/mock-ai",
    };
  }
}

function hasChangeIntent(question: string) {
  return /\b(relax(?:ed)?|slow(?:er)?|less packed|fewer|remove|replace|move|change|swap|shorter|longer|cheaper|less expensive|reduce (?:the )?budget|alternative|instead|suggest|include|add|skip|drop)\b/i.test(question);
}

function mockAssistantMessage(question: string) {
  if (/\b(price|cost|budget|cheap|expensive)\b/i.test(question)) {
    return "I can suggest removing a planned stop, but that does not guarantee savings. Current prices are not verified; review the recalculated budget and its estimate labels.";
  }
  if (/\b(weather|rain|forecast)\b/i.test(question)) {
    return "This local mock cannot confirm weather or venue availability. Check a current forecast before changing your plan.";
  }
  if (hasChangeIntent(question)) {
    return "I can prepare a local demo change for review. Nothing will change until you apply the validated proposal.";
  }
  return "This is a local mock response based only on the trip context supplied for this request. No external AI or web search was used.";
}

function mockChangeProposal(
  question: string,
  activities: NonNullable<AITripContext["activities"]>,
  candidates: NonNullable<AITripContext["candidatePlaces"]>,
) {
  const lastActivity = activities.at(-1);
  if (
    lastActivity &&
    activities.length > 1 &&
    /\b(cheaper|less expensive|reduce (?:the )?budget|cost less)\b/i.test(question)
  ) {
    return AssistantChangeProposalSchema.parse({
      summary: `Remove “${lastActivity.title}” to reduce the number of planned stops. Savings are not guaranteed; review the recalculated budget.`,
      operations: [{ type: "remove_item", activityKey: lastActivity.key }],
    });
  }
  if (
    lastActivity &&
    activities.length > 1 &&
    /\b(reorder|move|earlier|later|first|last)\b/i.test(question)
  ) {
    return AssistantChangeProposalSchema.parse({
      summary: `Move “${lastActivity.title}” earlier in its day. The route and schedule will be recalculated.`,
      operations: [{ type: "move_item", activityKey: lastActivity.key, direction: "up" }],
    });
  }
  const selectedPlaceKeys = new Set(
    activities
      .map((activity) => activity.placeKey)
      .filter((key): key is string => key !== undefined),
  );
  const alternative = candidates.find((candidate) => !selectedPlaceKeys.has(candidate.key));
  if (
    /\b(suggest|add|include)\b/i.test(question) &&
    /\b(food|meal|restaurant|cafe)\b/i.test(question)
  ) {
    const foodCandidate = candidates.find((candidate) =>
      !selectedPlaceKeys.has(candidate.key) &&
      /\b(food|restaurant|cafe|market|bakery)\b/i.test(`${candidate.name} ${candidate.category}`),
    );
    if (foodCandidate) {
      return AssistantChangeProposalSchema.parse({
        summary: `Add “${foodCandidate.name}” on Day 1. Route and schedule validation will run before applying.`,
        operations: [{ type: "add_item", placeKey: foodCandidate.key, dayNumber: 1 }],
      });
    }
  }
  if (
    lastActivity &&
    /\b(alternative|replace|instead|swap)\b/i.test(question) &&
    alternative
  ) {
    return AssistantChangeProposalSchema.parse({
      summary: `Replace “${lastActivity.title}” with another supplied destination candidate. The new schedule and budget will be recalculated.`,
      operations: [{
        type: "replace_item",
        activityKey: lastActivity.key,
        placeKey: alternative.key,
      }],
    });
  }
  if (
    lastActivity &&
    activities.length > 1 &&
    /\b(relax(?:ed)?|slow(?:er)?|less packed|fewer|remove)\b/i.test(question)
  ) {
    return AssistantChangeProposalSchema.parse({
      summary: `Remove “${lastActivity.title}” to leave more unplanned time. Other activities are preserved.`,
      operations: [{ type: "remove_item", activityKey: lastActivity.key }],
    });
  }
  const message = activities.length === 0
    ? "This trip has no structured activities to modify safely."
    : "The mock could not identify a safe change for that request. Your itinerary is unchanged.";
  return AssistantChangeProposalSchema.parse({ summary: message, operations: [] });
}

function mockItinerarySelections(context: AITripContext) {
  const places = context.candidatePlaces ?? [];
  const days = context.durationDays ?? 1;
  const perDay = context.pace === "relaxed" ? 2 : context.pace === "packed" ? 4 : 3;
  return places.slice(0, days * perDay).map((place, index) => ({
    placeKey: place.key,
    dayNumber: index % days + 1,
    sequence: Math.floor(index / days),
  }));
}
