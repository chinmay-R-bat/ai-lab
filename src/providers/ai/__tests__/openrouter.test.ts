import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { OpenRouterAIProvider } from "@/providers/ai/openrouter";

const request = {
  task: "recommend_places" as const,
  context: {
    destination: { city: "Bengaluru", country: "India" },
    durationDays: 3,
    interests: ["architecture"],
    candidatePlaces: [{ key: "place-0", name: "Sample Museum", category: "museum" }],
  },
  schemaName: "suggestions",
  outputSchema: z.object({ answer: z.string() }),
};

function successResponse(content: string) {
  return new Response(JSON.stringify({
    model: "test/model",
    choices: [{
      finish_reason: "stop",
      message: { content },
    }],
  }), { status: 200, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key-not-a-real-secret");
  vi.stubEnv("OPENROUTER_MODEL", "test/model");
  vi.stubEnv("OPENROUTER_BASE_URL", "https://openrouter.test/api/v1");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("OpenRouterAIProvider", () => {
  it("sends a minimized context with data collection denied and validates output", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        model: "test/model",
        provider: "test/downstream",
        choices: [{
          finish_reason: "stop",
          message: { content: '{"answer":"Consider the museum."}' },
        }],
      }), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await new OpenRouterAIProvider().generateStructured(request);

    expect(result).toMatchObject({
      status: "success",
      data: { answer: "Consider the museum." },
      model: "test/model",
      downstreamProvider: "test/downstream",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://openrouter.test/api/v1/chat/completions");
    expect(init.method).toBe("POST");
    expect(init.headers.get("Authorization")).toBe("Bearer test-key-not-a-real-secret");
    const body = JSON.parse(init.body);
    expect(body.provider).toEqual({ data_collection: "deny" });
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(JSON.stringify(body)).toContain("Bengaluru");
    expect(JSON.stringify(body)).not.toContain("test-key-not-a-real-secret");
  });

  it("rejects identity and exact-address fields instead of sending them", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const contextWithPrivateFields = {
      ...request.context,
      userEmail: "traveller@example.test",
      originAddress: "1 Private Road",
    };

    const result = await new OpenRouterAIProvider().generateStructured({
      ...request,
      context: contextWithPrivateFields,
    });

    expect(result).toMatchObject({ status: "unavailable", code: "invalid_request" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails closed on provider errors without retrying or dropping the data policy", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "private diagnostic" } }), { status: 400 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await new OpenRouterAIProvider().generateStructured(request);

    expect(result).toMatchObject({
      status: "unavailable",
      code: "provider_error",
      upstreamHttpStatus: 400,
    });
    expect(JSON.stringify(result)).not.toContain("private diagnostic");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).provider).toEqual({
      data_collection: "deny",
    });
  });

  it("does not call OpenRouter when no key is configured", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await new OpenRouterAIProvider().generateStructured(request);

    expect(result).toMatchObject({ status: "unavailable", code: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not call OpenRouter when no model is configured", async () => {
    vi.stubEnv("OPENROUTER_MODEL", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await new OpenRouterAIProvider().generateStructured(request);

    expect(result).toMatchObject({ status: "unavailable", code: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [401, "authentication_failed"],
    [403, "authentication_failed"],
    [402, "insufficient_credits"],
    [429, "rate_limited"],
    [504, "timeout"],
  ] as const)("maps upstream HTTP %i to %s without exposing its body", async (status, code) => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "private provider detail" } }), { status }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await new OpenRouterAIProvider().generateStructured(request);

    expect(result).toMatchObject({
      status: "unavailable",
      code,
      upstreamHttpStatus: status,
    });
    expect(JSON.stringify(result)).not.toContain("private provider detail");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("redacts recognizable personal data from prompt strings before sending", async () => {
    const fetchMock = vi.fn().mockResolvedValue(successResponse('{"answer":"Noted."}'));
    vi.stubGlobal("fetch", fetchMock);

    await new OpenRouterAIProvider().generateStructured({
      ...request,
      task: "explain_itinerary",
      question: "Contact me at person@example.test or +1 415 555 0134. I live at 10 Main Street.",
    });

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    const prompt = body.messages[1].content as string;
    expect(prompt).not.toContain("person@example.test");
    expect(prompt).not.toContain("415 555 0134");
    expect(prompt).not.toContain("10 Main Street");
    expect(prompt).toContain("[redacted email]");
    expect(prompt).toContain("[redacted phone]");
    expect(prompt).toContain("[redacted address]");
  });

  it("returns a typed failure for malformed or schema-invalid output", async () => {
    const fetchMock = vi.fn().mockResolvedValue(successResponse('{"answer":42}'));
    vi.stubGlobal("fetch", fetchMock);

    const result = await new OpenRouterAIProvider().generateStructured(request);

    expect(result).toMatchObject({ status: "unavailable", code: "invalid_response" });
  });

  it("rejects oversized responses even when content length is not provided", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(" ".repeat(1_000_001), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await new OpenRouterAIProvider().generateStructured(request);

    expect(result).toMatchObject({ status: "unavailable", code: "invalid_response" });
  });
});
