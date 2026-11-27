import { NextResponse } from "next/server";
import { z } from "zod";
import {
  aiResultResponse,
  createAIApplicationService,
  readAIRequest,
} from "@/app/api/ai/route-utils";
import { MockAIProvider } from "@/providers/ai/mock";

const BodySchema = z.strictObject({
  trip: z.unknown(),
  operations: z.unknown(),
});

export async function POST(request: Request) {
  const parsedBody = await readAIRequest(request, "assistant-apply", 20);
  if ("response" in parsedBody) return parsedBody.response;

  const parsed = BodySchema.safeParse(parsedBody.body);
  if (!parsed.success) {
    return NextResponse.json(
      { status: "unavailable", code: "invalid_request", message: "Invalid proposal application request." },
      { status: 400 },
    );
  }
  const result = createAIApplicationService(new MockAIProvider()).applyAssistantChanges(parsed.data);
  return aiResultResponse(result);
}
