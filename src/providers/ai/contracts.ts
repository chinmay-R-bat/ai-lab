import { z } from "zod";

const AITripContextSchema = z.strictObject({
  destination: z.strictObject({
    city: z.string().trim().min(1).max(100),
    country: z.string().trim().min(1).max(100),
  }),
  durationDays: z.number().int().min(1).max(366).optional(),
  dates: z.strictObject({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).optional(),
  travellerCount: z.number().int().min(1).max(20).optional(),
  budget: z.strictObject({
    amount: z.string().regex(/^(?:0|[1-9]\d*)(?:\.\d+)?$/).max(128),
    currency: z.string().regex(/^[A-Z]{3}$/),
    basis: z.enum(["whole_group", "per_person"]),
  }).optional(),
  pace: z.enum(["relaxed", "balanced", "packed"]).optional(),
  interests: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  candidatePlaces: z.array(z.strictObject({
    key: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
    name: z.string().trim().min(1).max(120),
    category: z.string().trim().min(1).max(60),
  })).max(40).optional(),
  activities: z.array(z.strictObject({
    key: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
    dayNumber: z.number().int().min(1).max(366),
    sequence: z.number().int().min(0).max(10_000),
    title: z.string().trim().min(1).max(120),
    durationMinutes: z.number().int().min(1).max(1_440),
    placeKey: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/).optional(),
  })).max(200).optional(),
});

export const AIRequestSchema = z.strictObject({
  task: z.enum(["recommend_places", "explain_itinerary", "suggest_alternatives"]),
  context: AITripContextSchema,
  question: z.string().trim().min(1).max(1_000).optional(),
}).superRefine((request, context) => {
  if (request.task !== "recommend_places" && !request.question) {
    context.addIssue({
      code: "custom",
      path: ["question"],
      message: "Assistant tasks require the current user question.",
    });
  }
});

export const AIProposedOperationSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("add_item"),
    placeKey: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
    dayNumber: z.number().int().positive(),
  }),
  z.strictObject({
    type: z.literal("remove_item"),
    activityKey: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
  }),
  z.strictObject({
    type: z.literal("replace_item"),
    activityKey: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
    placeKey: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
  }),
  z.strictObject({
    type: z.literal("move_item"),
    activityKey: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
    direction: z.enum(["up", "down"]),
  }),
  z.strictObject({
    type: z.literal("update_duration"),
    activityKey: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
    durationMinutes: z.number().int().positive().max(1_440),
  }),
  z.strictObject({
    type: z.literal("update_time"),
    activityKey: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
    startLocal: z.string().regex(/^\d{2}:\d{2}$/),
  }),
]);

export const ItineraryRecommendationSchema = z.strictObject({
  selections: z.array(z.strictObject({
    placeKey: z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/),
    dayNumber: z.number().int().positive().max(366),
    sequence: z.number().int().min(0).max(10_000),
  })).max(40),
});

export const AssistantAnswerSchema = z.strictObject({
  message: z.string().trim().min(1).max(2_000),
  proposalAvailable: z.boolean(),
});

export const AssistantChangeProposalSchema = z.strictObject({
  summary: z.string().trim().min(1).max(500),
  operations: z.array(AIProposedOperationSchema).max(20),
});

export type AIRequest = z.infer<typeof AIRequestSchema>;
export type AITripContext = AIRequest["context"];
export type AIProposedOperation = z.infer<typeof AIProposedOperationSchema>;
export type ItineraryRecommendation = z.infer<typeof ItineraryRecommendationSchema>;
export type AssistantAnswer = z.infer<typeof AssistantAnswerSchema>;
export type AssistantChangeProposal = z.infer<typeof AssistantChangeProposalSchema>;

export type AIProviderFailureCode =
  | "not_configured"
  | "invalid_request"
  | "timeout"
  | "rate_limited"
  | "authentication_failed"
  | "insufficient_credits"
  | "provider_error"
  | "invalid_response"
  | "live_disabled"
  | "consent_required";

export type AIProviderFailure = {
  code: AIProviderFailureCode;
  message: string;
  upstreamHttpStatus?: number;
};

export type AIProviderResult<T> =
  | {
      status: "success";
      data: T;
      provider: "mock" | "openrouter";
      model: string;
      downstreamProvider?: string;
      fallbackFrom?: AIProviderFailure;
    }
  | ({ status: "unavailable" } & AIProviderFailure);

export type StructuredAIRequest<T> = AIRequest & {
  schemaName: string;
  outputSchema: z.ZodType<T>;
};

export interface AIProvider {
  generateStructured<T>(
    request: StructuredAIRequest<T>,
  ): Promise<AIProviderResult<T>>;
}
