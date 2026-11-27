import { describe, expect, it } from "vitest";
import {
  InMemoryRateLimiter,
  readBoundedJson,
} from "@/lib/server/ai-request-guard";

describe("AI request guard", () => {
  it("limits requests within a rolling window and releases the key after expiry", () => {
    const limiter = new InMemoryRateLimiter(2, 1_000);
    expect(limiter.check("client", 100).allowed).toBe(true);
    expect(limiter.check("client", 200).allowed).toBe(true);
    expect(limiter.check("client", 300)).toMatchObject({
      allowed: false,
      retryAfterSeconds: 1,
    });
    expect(limiter.check("client", 1_101).allowed).toBe(true);
  });

  it("rejects oversized and malformed JSON request bodies", async () => {
    const oversized = new Request("http://localhost/api/ai", {
      method: "POST",
      body: "x".repeat(33),
    });
    const malformed = new Request("http://localhost/api/ai", {
      method: "POST",
      body: "{",
    });

    await expect(readBoundedJson(oversized, 32)).resolves.toEqual({ status: "too_large" });
    await expect(readBoundedJson(malformed, 32)).resolves.toEqual({ status: "invalid_json" });
  });

  it("parses a bounded JSON request body", async () => {
    const request = new Request("http://localhost/api/ai", {
      method: "POST",
      body: JSON.stringify({ question: "hello" }),
    });

    await expect(readBoundedJson(request, 32)).resolves.toEqual({
      status: "success",
      value: { question: "hello" },
    });
  });
});
