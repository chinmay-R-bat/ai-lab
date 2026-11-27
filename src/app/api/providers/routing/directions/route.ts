import { NextResponse } from "next/server";
import { z } from "zod";
import { getRoutingProvider } from "@/providers/selection";

const ProfileSchema = z.enum(["driving-car", "cycling-regular", "foot-walking"]);
const CoordinateSchema = z.tuple([
  z.number().finite().min(-180).max(180),
  z.number().finite().min(-90).max(90),
]);
const InputSchema = z.object({
  coordinates: z.array(CoordinateSchema).min(2).max(50),
  profile: ProfileSchema,
});

export async function POST(request: Request) {
  const parsed = InputSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ status: "unavailable", message: "Invalid directions request." }, { status: 400 });
  }
  const result = await getRoutingProvider().directions(parsed.data);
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
