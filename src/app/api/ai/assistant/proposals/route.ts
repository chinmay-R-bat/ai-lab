import { NextResponse } from "next/server";
import { z } from "zod";
import {
  aiResultResponse,
  createAIServiceForRequest,
  readAIRequest,
} from "@/app/api/ai/route-utils";

const BodySchema = z.strictObject({
  trip: z.unknown(),
  question: z.string().trim().min(1).max(1_000),
  useLiveAI: z.boolean().optional(),
  disclosureVersion: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  const parsedBody = await readAIRequest(request, "assistant-proposals", 5);
  if ("response" in parsedBody) return parsedBody.response;

  const parsed = BodySchema.safeParse(parsedBody.body);
  if (!parsed.success) {
    return NextResponse.json(
      { status: "unavailable", code: "invalid_request", message: "Invalid proposal request." },
      { status: 400 },
    );
  }
  const selected = createAIServiceForRequest(parsed.data);
  if (selected.status === "error") return aiResultResponse(selected.error);
  const result = await selected.service.proposeAssistantChanges({
    trip: parsed.data.trip,
    question: parsed.data.question,
  });
  return aiResultResponse(result);
}
