const responseCache = new Map<string, { expiresAt: number; value: unknown }>();
const inFlight = new Map<string, Promise<unknown>>();

export type ProviderHttpError = {
  status: "unavailable";
  message: string;
  upstreamHttpStatus?: number;
  upstreamDetail?: string;
};

export type ProviderFetchInput = {
  url: string;
  init?: RequestInit;
  cacheKey?: string;
  cacheTtlMs?: number;
  timeoutMs?: number;
  retryOnTransient?: boolean;
  onDiagnostic?: (event: { outcome: "http_response" | "network_error" | "timeout" | "json_parse_error"; response?: Response; body?: string; errorName?: string }) => void;
};

export async function providerFetchJson(input: ProviderFetchInput): Promise<{ status: "success"; data: unknown } | ProviderHttpError> {
  const cacheKey = input.cacheKey ?? `${input.init?.method ?? "GET"}:${input.url}:${JSON.stringify(input.init?.body ?? null)}`;
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { status: "success", data: cached.value };
  }
  if (inFlight.has(cacheKey)) {
    try {
      const value = await inFlight.get(cacheKey);
      return { status: "success", data: value };
    } catch {
      return unavailable("The shared provider request failed.");
    }
  }

  const request = fetchWithPolicy(
    input.url,
    input.init,
    input.timeoutMs ?? 12_000,
    input.retryOnTransient ?? true,
  )
    .then(async (response) => {
      if (!response.ok) {
        const status = response.status;
        const body = await response.clone().text().catch(() => "");
        input.onDiagnostic?.({ outcome: "http_response", response, body });
        const upstreamDetail = await readUpstreamDetail(new Response(body, { status }));
        if (status === 401 || status === 403) {
          throw Object.assign(new Error("Provider authentication was rejected."), {
            upstreamHttpStatus: status,
            upstreamDetail,
          });
        }
        if (status === 429) {
          throw Object.assign(new Error("Provider rate limit reached; try again later."), {
            upstreamHttpStatus: status,
            upstreamDetail,
          });
        }
        if (status === 504) {
          throw Object.assign(new Error("Provider timed out."), {
            upstreamHttpStatus: status,
            upstreamDetail,
          });
        }
        throw Object.assign(new Error(`Provider returned HTTP ${status}.`), {
          upstreamHttpStatus: status,
          upstreamDetail,
        });
      }
      let value: unknown;
      try {
        value = await response.json();
      } catch (error) {
        input.onDiagnostic?.({ outcome: "json_parse_error", response, errorName: error instanceof Error ? error.name : "UnknownError" });
        throw error;
      }
      responseCache.set(cacheKey, {
        expiresAt: Date.now() + (input.cacheTtlMs ?? 15 * 60 * 1000),
        value,
      });
      return value;
    })
    .finally(() => {
      inFlight.delete(cacheKey);
    });

  inFlight.set(cacheKey, request);
  try {
    const value = await request;
    return { status: "success", data: value };
  } catch (error) {
    input.onDiagnostic?.({ outcome: error instanceof Error && error.name === "AbortError" ? "timeout" : "network_error", errorName: error instanceof Error ? error.name : "UnknownError" });
    const upstreamHttpStatus =
      error && typeof error === "object" && "upstreamHttpStatus" in error
        ? Number(error.upstreamHttpStatus)
        : undefined;
    const upstreamDetail =
      error && typeof error === "object" && "upstreamDetail" in error &&
      typeof error.upstreamDetail === "string"
        ? error.upstreamDetail
        : undefined;
    const message =
      error instanceof Error
        ? error.message
        : "The external provider request failed.";
    return unavailable(message, upstreamHttpStatus, upstreamDetail);
  }
}

async function fetchWithPolicy(
  url: string,
  init: RequestInit | undefined,
  timeoutMs: number,
  retryOnTransient: boolean,
) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      if (
        response.ok ||
        response.status === 429 ||
        response.status === 504 ||
        ![408, 500, 502, 503].includes(response.status) ||
        attempt === 1 ||
        !retryOnTransient
      ) {
        return response;
      }
      await delay(250 * (attempt + 1));
    } catch (error) {
      lastError = error;
      if (attempt === 1 || !retryOnTransient) break;
      await delay(250 * (attempt + 1));
    } finally {
      clearTimeout(timeout);
    }
  }
  if (lastError instanceof Error) throw lastError;
  throw new Error("The external provider request timed out.");
}

function delay(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function readUpstreamDetail(response: Response) {
  let body: string;
  try {
    body = await response.text();
  } catch {
    return undefined;
  }
  let detail = "";
  try {
    const payload: unknown = JSON.parse(body);
    if (payload && typeof payload === "object") {
      const record = payload as Record<string, unknown>;
      for (const key of ["remark", "message", "detail", "description"]) {
        if (typeof record[key] === "string") {
          detail = record[key];
          break;
        }
      }
      if (!detail && record.error && typeof record.error === "object") {
        const error = record.error as Record<string, unknown>;
        if (typeof error.message === "string") detail = error.message;
      }
    }
  } catch {
    detail = body.replace(/<[^>]*>/g, " ");
  }
  const sanitized = detail
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/(authorization|api[_\s-]*key|access[_\s-]*token|password)\s*[:=]\s*["']?[^"'\s,;}]+/gi, "$1=[redacted]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
  return sanitized || undefined;
}

function unavailable(
  message: string,
  upstreamHttpStatus?: number,
  upstreamDetail?: string,
): ProviderHttpError {
  return {
    status: "unavailable",
    message,
    ...(upstreamHttpStatus === undefined ? {} : { upstreamHttpStatus }),
    ...(upstreamDetail ? { upstreamDetail } : {}),
  };
}
