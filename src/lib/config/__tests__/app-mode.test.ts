import { describe, expect, it } from "vitest";
import {
  parseAppMode,
  parseSupabasePublicConfig,
} from "@/lib/config/app-mode";

describe("application mode configuration", () => {
  it("defaults to demo mode when unset", () => {
    expect(parseAppMode(undefined)).toBe("demo");
    expect(parseAppMode("")).toBe("demo");
  });

  it("accepts only demo and supabase modes", () => {
    expect(parseAppMode("supabase")).toBe("supabase");
    expect(parseAppMode("demo")).toBe("demo");
    expect(() => parseAppMode("connected")).toThrow();
  });

  it("treats absent or invalid public settings as unavailable", () => {
    expect(parseSupabasePublicConfig({ url: undefined, publishableKey: undefined })).toBeNull();
    expect(parseSupabasePublicConfig({ url: "not a URL", publishableKey: "public" })).toBeNull();
  });

  it("accepts the publishable key without requiring an elevated key", () => {
    expect(parseSupabasePublicConfig({
      url: "https://project.supabase.co",
      publishableKey: "sb_publishable_example",
    })).toEqual({
      url: "https://project.supabase.co",
      publishableKey: "sb_publishable_example",
    });
  });
});
