import { z } from "zod";
import { ItineraryPatchOperationSchema } from "@/domain/planning/patches";
import { StructuredTripDraftSchema } from "@/domain/planning/structured-trip-schema";

const AIProviderFailureSchema = z.strictObject({
  code: z.enum([
    "not_configured",
    "invalid_request",
    "timeout",
    "rate_limited",
    "authentication_failed",
    "insufficient_credits",
    "provider_error",
    "invalid_response",
    "live_disabled",
    "consent_required",
  ]),
  message: z.string().min(1).max(500),
  upstreamHttpStatus: z.number().int().min(100).max(599).optional(),
});

const AIUnavailableSchema = z.strictObject({
  status: z.literal("unavailable"),
  code: AIProviderFailureSchema.shape.code,
  message: z.string().min(1).max(500),
  upstreamHttpStatus: AIProviderFailureSchema.shape.upstreamHttpStatus,
});

export type AIClientResponse<T> =
  | {
      status: "success";
      provider: "mock" | "openrouter";
      model: string;
      downstreamProvider?: string;
      data: T;
      fallbackFrom?: z.infer<typeof AIProviderFailureSchema>;
    }
  | z.infer<typeof AIUnavailableSchema>;

export const ItineraryProposalResponseSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("success"),
    provider: z.enum(["mock", "openrouter"]),
    model: z.string().min(1).max(100),
    downstreamProvider: z.string().min(1).max(100).optional(),
    fallbackFrom: AIProviderFailureSchema.optional(),
    data: z.strictObject({
      summary: z.string().min(1).max(500),
      generationMode: z.enum(["mock_ai", "live_ai", "deterministic_fallback"]),
      trip: StructuredTripDraftSchema,
    }),
  }),
  AIUnavailableSchema,
]);

export const AssistantAnswerResponseSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("success"),
    provider: z.enum(["mock", "openrouter"]),
    model: z.string().min(1).max(100),
    downstreamProvider: z.string().min(1).max(100).optional(),
    fallbackFrom: AIProviderFailureSchema.optional(),
    data: z.strictObject({
      message: z.string().min(1).max(2_000),
      proposalAvailable: z.boolean(),
    }),
  }),
  AIUnavailableSchema,
]);

export const AssistantProposalResponseSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("success"),
    provider: z.enum(["mock", "openrouter"]),
    model: z.string().min(1).max(100),
    downstreamProvider: z.string().min(1).max(100).optional(),
    fallbackFrom: AIProviderFailureSchema.optional(),
    data: z.strictObject({
      summary: z.string().min(1).max(500),
      operations: z.array(ItineraryPatchOperationSchema).max(20),
      preview: z.strictObject({
        activitiesBefore: z.number().int().nonnegative(),
        activitiesAfter: z.number().int().nonnegative(),
        budgetStatus: z.enum(["within_budget", "at_risk", "over_budget", "incomplete"]),
        feasibilityStatus: z.enum(["feasible", "partially_feasible", "infeasible", "not_enough_data"]),
        canApply: z.boolean(),
        blockingIssues: z.array(z.string().min(1).max(1_000)).max(100),
      }),
    }),
  }),
  AIUnavailableSchema,
]);

export const AssistantApplyResponseSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("success"),
    provider: z.enum(["mock", "openrouter"]),
    model: z.string().min(1).max(100),
    downstreamProvider: z.string().min(1).max(100).optional(),
    fallbackFrom: AIProviderFailureSchema.optional(),
    data: z.strictObject({ trip: StructuredTripDraftSchema }),
  }),
  AIUnavailableSchema,
]);

export async function postAIRequest<T>(
  url: string,
  body: unknown,
  responseSchema: z.ZodType<AIClientResponse<T>>,
): Promise<Extract<AIClientResponse<T>, { status: "success" }>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("The Wayfinder AI endpoint could not be reached. Check your connection and retry.");
  }

  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch {
    throw new Error("The Wayfinder AI endpoint returned invalid JSON. Retry the request.");
  }
  const parsed = responseSchema.safeParse(responseBody);
  if (!parsed.success) {
    throw new Error("The Wayfinder AI endpoint returned an unexpected response. Retry the request.");
  }
  if (!response.ok || parsed.data.status !== "success") {
    throw new Error(
      parsed.data.status === "unavailable"
        ? parsed.data.message
        : `The Wayfinder AI endpoint returned HTTP ${response.status}.`,
    );
  }
  return parsed.data;
}
