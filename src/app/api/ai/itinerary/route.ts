import { NextResponse } from "next/server";
import { z } from "zod";
import {
  aiResultResponse,
  createAIServiceForRequest,
  readAIRequest,
} from "@/app/api/ai/route-utils";

const BodySchema = z.strictObject({
  request: z.unknown(),
  destinationOverride: z.unknown().optional(),
  useLiveAI: z.boolean().optional(),
  disclosureVersion: z.string().max(40).optional(),
});

export async function POST(request: Request) {
  const parsedBody = await readAIRequest(request, "itinerary", 10);
  if ("response" in parsedBody) return parsedBody.response;

  const parsed = BodySchema.safeParse(parsedBody.body);
  if (!parsed.success) {
    return NextResponse.json(
      { status: "unavailable", code: "invalid_request", message: "Invalid itinerary request." },
      { status: 400 },
    );
  }
  const selected = createAIServiceForRequest(parsed.data);
  if (selected.status === "error") return aiResultResponse(selected.error);
  const result = await selected.service.generateItineraryProposal({
    request: parsed.data.request,
    ...(parsed.data.destinationOverride === undefined
      ? {}
      : { destinationOverride: parsed.data.destinationOverride }),
  });
  return aiResultResponse(result);
}
