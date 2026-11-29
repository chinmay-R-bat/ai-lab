import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "@/lib/supabase/redirect";

describe("safeRedirectPath", () => {
  it("keeps same-origin relative paths and query state", () => {
    expect(safeRedirectPath("/trips?filter=draft#list")).toBe("/trips?filter=draft#list");
  });

  it("rejects absolute and protocol-relative destinations", () => {
    expect(safeRedirectPath("https://example.com/steal")).toBe("/trips");
    expect(safeRedirectPath("//example.com/steal")).toBe("/trips");
  });

  it("falls back for empty or malformed redirect values", () => {
    expect(safeRedirectPath(null, "/settings")).toBe("/settings");
    expect(safeRedirectPath("\u0000oops")).toBe("/trips");
  });
});
