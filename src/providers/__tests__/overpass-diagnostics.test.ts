import { describe, expect, it, vi } from "vitest";
import { safeOverpassHostname, sanitizeOverpassBody, logOverpassDiagnostic } from "@/providers/overpass-diagnostics";

describe("temporary Overpass diagnostics", () => {
  it("logs only endpoint hostname and bounded response metadata", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    logOverpassDiagnostic({ endpointHostname: safeOverpassHostname("https://user:secret@example.test/path?key=secret"), outcome: "http_response", status: 502 });
    expect(warn.mock.calls[0]?.[1]).toMatchObject({ endpointHostname: "example.test", status: 502 });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret");
    warn.mockRestore();
  });

  it("redacts coordinates, addresses, credentials, URLs, and bounds the body", () => {
    const body = sanitizeOverpassBody("Bad gateway https://host/?token=secret 12.9716,77.5946 user@example.com api_key=secret " + "x".repeat(300));
    expect(body).toContain("Bad gateway");
    expect(body).not.toContain("12.9716");
    expect(body).not.toContain("77.5946");
    expect(body).not.toContain("user@example.com");
    expect(body).not.toContain("secret");
    expect(body?.length).toBeLessThanOrEqual(160);
  });
});
