import { NextResponse } from "next/server";
import {
  MockAttractionLookupProvider,
  MockCostEstimateProvider,
  MockTravelTimeMatrixProvider,
} from "@/providers/mock/mock-providers";
import { getPlacesProvider } from "@/providers/selection";
import type { AIProvider, AIProviderResult } from "@/providers/ai/contracts";
import { selectAIProvider } from "@/providers/ai/selection";
import { AIApplicationService } from "@/services/ai-application-service";
import {
  checkAIRateLimit,
  readBoundedJson,
} from "@/lib/server/ai-request-guard";

const MAX_BODY_BYTES = 512_000;

export async function readAIRequest(
  request: Request,
  route: string,
  requestsPerMinute: number,
) {
  const rate = checkAIRateLimit(route, request, requestsPerMinute);
  if (!rate.allowed) {
    return {
      response: NextResponse.json(
        {
          status: "unavailable",
          code: "rate_limited",
          message: "Too many AI requests. Wait briefly, then try again.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      ),
    };
  }

  const body = await readBoundedJson(request, MAX_BODY_BYTES);
  if (body.status === "too_large") {
    return {
      response: NextResponse.json(
        { status: "unavailable", code: "invalid_request", message: "The request exceeds the 512 KB limit." },
        { status: 413 },
      ),
    };
  }
  if (body.status === "invalid_json") {
    return {
      response: NextResponse.json(
        { status: "unavailable", code: "invalid_request", message: "The request body must be valid JSON." },
        { status: 400 },
      ),
    };
  }
  return { body: body.value };
}

export function createAIApplicationService(aiProvider: AIProvider) {
  return new AIApplicationService(
    aiProvider,
    {
      attractions: new MockAttractionLookupProvider(),
      routing: new MockTravelTimeMatrixProvider(),
      costs: new MockCostEstimateProvider(),
      places: getPlacesProvider(),
    },
  );
}

export function createAIServiceForRequest(input: {
  useLiveAI?: boolean;
  disclosureVersion?: string;
}) {
  const selection = selectAIProvider({
    useLiveAI: input.useLiveAI ?? false,
    ...(input.disclosureVersion ? { disclosureVersion: input.disclosureVersion } : {}),
  });
  return selection.status === "success"
    ? { status: "success" as const, service: createAIApplicationService(selection.provider) }
    : { status: "error" as const, error: selection.error };
}

export function aiResultResponse<T>(result: AIProviderResult<T>) {
  if (result.status === "success") {
    return NextResponse.json(result);
  }
  const status = result.code === "invalid_request"
    ? 400
    : result.code === "consent_required" || result.code === "live_disabled"
    ? 403
    : result.code === "invalid_response"
      ? 422
      : result.code === "timeout"
        ? 504
        : result.code === "rate_limited"
          ? 429
          : result.code === "authentication_failed" || result.code === "provider_error"
            ? 502
            : 503;
  return NextResponse.json(result, { status });
}
