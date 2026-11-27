import { describe, expect, it } from "vitest";
import { validateSchedule } from "@/domain/planning/schedule";
import { activity, tripRequest } from "./fixtures";

describe("schedule validation", () => {
  it("detects nested overlaps instead of checking only adjacent activities", () => {
    const result = validateSchedule(tripRequest(), [
      activity({ id: "long", startLocal: "09:00", endLocal: "12:00", durationMinutes: 180 }),
      activity({ id: "middle", startLocal: "10:00", endLocal: "10:30", durationMinutes: 30, sequence: 1 }),
      activity({ id: "later", startLocal: "11:00", endLocal: "11:30", durationMinutes: 30, sequence: 2 }),
    ]);
    expect(result.warnings.filter((item) => item.code === "activity_overlap")).toHaveLength(2);
  });

  it("rejects a nonpositive duration at the validation boundary", () => {
    const result = validateSchedule(tripRequest(), [
      { ...activity(), durationMinutes: 0 },
    ]);
    expect(result.warnings[0]?.code).toBe("invalid_duration");
    expect(result.intervals).toHaveLength(0);
  });

  it("rejects local dates outside the trip's half-open date range", () => {
    const result = validateSchedule(tripRequest(), [
      activity({ localDate: "2026-09-11", dayNumber: 2 }),
    ]);
    expect(result.warnings.some((item) => item.code === "date_boundary")).toBe(true);
  });

  it("compares activities across their own local time zones", () => {
    const result = validateSchedule(tripRequest(), [
      activity({
        id: "rome",
        localDate: "2026-09-10",
        startLocal: "10:00",
        endLocal: "11:00",
        timeZone: "Europe/Rome",
        durationMinutes: 60,
      }),
      activity({
        id: "london",
        localDate: "2026-09-10",
        startLocal: "08:30",
        endLocal: "09:30",
        timeZone: "Europe/London",
        durationMinutes: 60,
        sequence: 1,
      }),
    ]);
    expect(result.warnings.some((item) => item.code === "activity_overlap")).toBe(true);
  });

  it("rejects a daylight-saving spring-forward local time that never occurs", () => {
    const result = validateSchedule(
      tripRequest({
        startDate: "2026-03-29",
        endDate: "2026-03-30",
        destinationTimeZone: "Europe/Rome",
      }),
      [
        activity({
          localDate: "2026-03-29",
          startLocal: "02:30",
          endLocal: "03:30",
          durationMinutes: 60,
        }),
      ],
    );
    expect(result.warnings.some((item) => item.code === "invalid_local_time")).toBe(true);
  });

  it("requires an explicit choice for a repeated fall-back local time", () => {
    const base = {
      localDate: "2026-10-25",
      startLocal: "02:10",
      endLocal: "03:10",
      durationMinutes: 120,
    };
    const request = tripRequest({
      startDate: "2026-10-25",
      endDate: "2026-10-26",
      destinationTimeZone: "Europe/Rome",
    });
    const unresolved = validateSchedule(request, [activity(base)]);
    expect(
      unresolved.warnings.some((item) => item.code === "ambiguous_local_time"),
    ).toBe(true);

    const resolved = validateSchedule(request, [
      activity({ ...base, startDisambiguation: "earlier" }),
    ]);
    expect(resolved.warnings).toHaveLength(0);
    expect(resolved.intervals).toHaveLength(1);
  });
});
