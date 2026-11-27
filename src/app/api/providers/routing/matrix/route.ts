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
    return NextResponse.json({ status: "unavailable", message: "Invalid routing request." }, { status: 400 });
  }
  const result = await getRoutingProvider().matrix(parsed.data);
  return NextResponse.json(result, {
    status: result.status === "success" ? 200 : 503,
  });
}

async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
