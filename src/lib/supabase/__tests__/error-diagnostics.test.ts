import { afterEach, describe, expect, it, vi } from "vitest";
import { logTripSnapshotRpcFailure } from "@/lib/supabase/error-diagnostics";

describe("Supabase RPC diagnostics", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs only allow-listed error metadata and redacts values that may contain trip data or credentials", () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const supabaseError = {
      name: "PostgrestError",
      code: "22023",
      message: 'invalid value "A private trip title" for request',
      details: "Failing row contains private trip data",
      hint: "Bearer secret-token",
      stack: "must not be logged",
      cookie: "must not be logged",
    };
    logTripSnapshotRpcFailure(supabaseError);

    expect(logger).toHaveBeenCalledOnce();
    const [label, fields] = logger.mock.calls[0];
    expect(label).toBe("Supabase save_trip_snapshot failed");
    expect(fields).toEqual({
      name: "PostgrestError",
      code: "22023",
      message: "invalid value [redacted-value] for request",
      details: "[redacted]",
      hint: "Bearer [redacted]",
    });
    expect(JSON.stringify(fields)).not.toContain("private trip");
    expect(JSON.stringify(fields)).not.toContain("secret-token");
    expect(JSON.stringify(fields)).not.toContain("stack");
    expect(JSON.stringify(fields)).not.toContain("cookie");
  });
});
