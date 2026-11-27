import { NextResponse } from "next/server";
import { z } from "zod";
import { getGeocodingProvider } from "@/providers/selection";

const InputSchema = z.object({
  query: z.string().trim().min(2).max(100),
});

export async function POST(request: Request) {
  const parsed = InputSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ status: "unavailable", message: "Invalid city search." }, { status: 400 });
  }
  const result = await getGeocodingProvider().search(parsed.data.query);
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
