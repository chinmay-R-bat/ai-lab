const RATE_WINDOW_MS = 60_000;
const MAX_RATE_LIMIT_KEYS = 2_000;

export type BoundedJsonResult =
  | { status: "success"; value: unknown }
  | { status: "invalid_json" }
  | { status: "too_large" };

export async function readBoundedJson(
  request: Request,
  maximumBytes: number,
): Promise<BoundedJsonResult> {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const declaredLength = Number(contentLength);
    if (!Number.isSafeInteger(declaredLength) || declaredLength < 0) {
      return { status: "invalid_json" };
    }
    if (declaredLength > maximumBytes) return { status: "too_large" };
  }

  const reader = request.body?.getReader();
  if (!reader) return { status: "invalid_json" };
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let bytesRead = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytesRead += value.byteLength;
      if (bytesRead > maximumBytes) {
        try {
          await reader.cancel();
        } catch {
          return { status: "too_large" };
        }
        return { status: "too_large" };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return { status: "success", value: JSON.parse(text) as unknown };
  } catch {
    return { status: "invalid_json" };
  }
}

export class InMemoryRateLimiter {
  private readonly requests = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs = RATE_WINDOW_MS,
    private readonly maximumKeys = MAX_RATE_LIMIT_KEYS,
  ) {}

  check(key: string, now = Date.now()) {
    const cutoff = now - this.windowMs;
    for (const [knownKey, timestamps] of this.requests) {
      const active = timestamps.filter((timestamp) => timestamp > cutoff);
      if (active.length === 0) this.requests.delete(knownKey);
      else this.requests.set(knownKey, active);
    }

    const timestamps = this.requests.get(key) ?? [];
    if (timestamps.length >= this.limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((timestamps[0] + this.windowMs - now) / 1_000),
        ),
      };
    }
    if (!this.requests.has(key) && this.requests.size >= this.maximumKeys) {
      return { allowed: false, retryAfterSeconds: 60 };
    }

    timestamps.push(now);
    this.requests.set(key, timestamps);
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

type GlobalRateLimitStore = typeof globalThis & {
  wayfinderAIApiRateLimits?: Map<string, InMemoryRateLimiter>;
};

const globalRateLimitStore = globalThis as GlobalRateLimitStore;
const rateLimiters = globalRateLimitStore.wayfinderAIApiRateLimits ?? new Map();
globalRateLimitStore.wayfinderAIApiRateLimits = rateLimiters;

export function checkAIRateLimit(
  route: string,
  request: Request,
  limit: number,
) {
  let limiter = rateLimiters.get(route);
  if (!limiter) {
    limiter = new InMemoryRateLimiter(limit);
    rateLimiters.set(route, limiter);
  }
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const identifier = forwardedFor && forwardedFor.length <= 128
    ? forwardedFor
    : "unknown";
  return limiter.check(`${route}:${identifier}`);
}
