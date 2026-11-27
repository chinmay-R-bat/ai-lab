import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrencyProvider } from "@/providers/selection";

const InputSchema = z.object({
  from: z.string().length(3).regex(/^[A-Za-z]{3}$/),
  to: z.string().length(3).regex(/^[A-Za-z]{3}$/),
});

export async function POST(request: Request) {
  const parsed = InputSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ status: "unavailable", message: "Invalid currency request." }, { status: 400 });
  }
  const result = await getCurrencyProvider().convert(parsed.data);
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
