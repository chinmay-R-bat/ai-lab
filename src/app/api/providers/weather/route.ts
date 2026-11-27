import { NextResponse } from "next/server";
import { z } from "zod";
import { getWeatherProvider } from "@/providers/selection";

const InputSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function POST(request: Request) {
  const parsed = InputSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ status: "unavailable", message: "Invalid weather request." }, { status: 400 });
  }
  const result = await getWeatherProvider().forecast(parsed.data);
  return NextResponse.json(result, {
    status: result.status === "success" ? 200 : 422,
  });
}

async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
