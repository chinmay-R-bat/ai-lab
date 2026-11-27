import { afterEach, describe, expect, it, vi } from "vitest";
import { searchCities } from "@/components/forms/city-search-request";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("city search request", () => {
  it("returns validated Bengaluru geocoding results", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: "success",
            data: [
              {
                id: "open-meteo:1277333",
                name: "Bengaluru",
                country: "India",
                admin1: "Karnataka",
                latitude: 12.9716,
                longitude: 77.5946,
                timezone: "Asia/Kolkata",
                status: "verified",
                provider: "open-meteo",
                fetchedAt: "2026-09-01T12:00:00.000Z",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const result = await searchCities("Bengaluru", new AbortController().signal);

    expect(result.status).toBe("success");
    if (result.status === "success") {
      expect(result.data[0]).toMatchObject({
        name: "Bengaluru",
        country: "India",
        admin1: "Karnataka",
        latitude: 12.9716,
        longitude: 77.5946,
        status: "verified",
      });
    }
  });

  it("distinguishes an empty search from provider unavailability", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "success", data: [] }), {
          status: 200,
        }),
      ),
    );
    expect(await searchCities("NoSuchCity", new AbortController().signal)).toEqual({
      status: "empty",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: "unavailable",
            message: "Provider unavailable",
            upstreamHttpStatus: 503,
          }),
          { status: 503 },
        ),
      ),
    );
    const unavailable = await searchCities(
      "Bengaluru",
      new AbortController().signal,
    );
    expect(unavailable).toMatchObject({
      status: "unavailable",
      message: expect.stringContaining("application HTTP 503, upstream HTTP 503"),
    });
  });

  it("returns an error for an invalid response instead of leaving loading unresolved", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: "success", data: { city: "Bengaluru" } }), {
          status: 200,
        }),
      ),
    );

    expect(await searchCities("Bengaluru", new AbortController().signal)).toMatchObject({
      status: "error",
      message: "City search returned an invalid response. Retry.",
    });
  });

  it("terminates a timed-out request with a timeout state", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true },
          );
        }),
      ),
    );

    const pending = searchCities(
      "Bengaluru",
      new AbortController().signal,
      100,
    );
    await vi.advanceTimersByTimeAsync(100);

    expect(await pending).toMatchObject({
      status: "timeout",
      message: expect.stringContaining("timed out"),
    });
  });

  it("treats a cancelled stale request separately from failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true },
          );
        }),
      ),
    );
    const controller = new AbortController();
    const pending = searchCities("Bengaluru", controller.signal);
    controller.abort();

    expect(await pending).toEqual({ status: "aborted" });
  });
});
