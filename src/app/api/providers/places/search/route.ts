import { NextResponse } from "next/server";
import { z } from "zod";
import { getPlacesProvider } from "@/providers/selection";

const InputSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  radiusMeters: z.number().int().min(500).max(15_000),
});

export async function POST(request: Request) {
  const parsed = InputSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ status: "unavailable", message: "Invalid place-search coordinates." }, { status: 400 });
  }
  const result = await getPlacesProvider().searchNearby(parsed.data);
  const appStatus =
    result.status === "success"
      ? 200
      : result.upstreamHttpStatus === 429
        ? 429
        : result.upstreamHttpStatus === 504
          ? 504
          : result.upstreamHttpStatus === 401 || result.upstreamHttpStatus === 403
            ? 502
            : result.upstreamHttpStatus === 503
              ? 503
              : 503;
  return NextResponse.json(result, {
    status: appStatus,
  });
}

async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
