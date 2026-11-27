import { describe, expect, it } from "vitest";
import {
  sequenceDayByRoute,
  type RouteDurationMatrix,
} from "@/domain/planning/routing";
import { activity } from "./fixtures";

const syntheticMatrix: RouteDurationMatrix = {
  entries: [
    {
      fromPlaceId: "origin",
      toPlaceId: "place-c",
      mode: "walk",
      durationMinutes: 10,
      status: "mock",
      source: "Synthetic test fixture (not travel data)",
    },
    {
      fromPlaceId: "origin",
      toPlaceId: "place-b",
      mode: "walk",
      durationMinutes: 20,
      status: "mock",
      source: "Synthetic test fixture (not travel data)",
    },
    {
      fromPlaceId: "place-c",
      toPlaceId: "place-b",
      mode: "walk",
      durationMinutes: 5,
      status: "mock",
      source: "Synthetic test fixture (not travel data)",
    },
  ],
};

describe("deterministic route sequencing heuristic", () => {
  it("chooses the shortest currently reachable next stop and emits labelled mock legs", () => {
    const result = sequenceDayByRoute(
      [
        activity({ id: "b", placeId: "place-b", sequence: 1 }),
        activity({ id: "c", placeId: "place-c", sequence: 2 }),
      ],
      syntheticMatrix,
      { mode: "walk", startPlaceId: "origin" },
    );
    expect(result.orderedActivityIds).toEqual(["c", "b"]);
    expect(result.legs.map((leg) => leg.durationMinutes)).toEqual([10, 5]);
    expect(result.legs.every((leg) => leg.status === "mock")).toBe(true);
    expect(result.legs.every((leg) => leg.source?.includes("Synthetic test fixture"))).toBe(true);
    expect(result.optimalityGuaranteed).toBe(false);
    expect(result.method).toBe("greedy-duration-heuristic");
  });

  it("breaks equal-duration ties by the existing sequence, not iteration order", () => {
    const matrix = {
      entries: [
        { ...syntheticMatrix.entries[0], toPlaceId: "place-b", durationMinutes: 10 },
        { ...syntheticMatrix.entries[0], toPlaceId: "place-c", durationMinutes: 10 },
      ],
    };
    const result = sequenceDayByRoute(
      [
        activity({ id: "c", placeId: "place-c", sequence: 2 }),
        activity({ id: "b", placeId: "place-b", sequence: 1 }),
      ],
      matrix,
      { mode: "walk", startPlaceId: "origin" },
    );
    expect(result.orderedActivityIds).toEqual(["b", "c"]);
  });

  it("keeps stable order and marks missing route legs instead of inventing a duration", () => {
    const result = sequenceDayByRoute(
      [
        activity({ id: "a", placeId: "place-a", sequence: 0 }),
        activity({ id: "b", placeId: "place-b", sequence: 1 }),
      ],
      { entries: [] },
      { mode: "walk" },
    );
    expect(result.orderedActivityIds).toEqual(["a", "b"]);
    expect(result.legs).toHaveLength(0);
    expect(result.missingTransitions).toHaveLength(1);
    expect(result.warnings[0]?.code).toBe("missing_route_leg");
  });

  it("does not claim a route duration for an unsupported mode", () => {
    const result = sequenceDayByRoute(
      [
        activity({ id: "a", placeId: "place-a", sequence: 0 }),
        activity({ id: "b", placeId: "place-b", sequence: 1 }),
      ],
      {
        entries: [
          {
            fromPlaceId: "place-a",
            toPlaceId: "place-b",
            mode: "drive",
            durationMinutes: 12,
            status: "mock",
            source: "Synthetic test fixture (not travel data)",
          },
        ],
      },
      { mode: "walk" },
    );
    expect(result.legs).toHaveLength(0);
    expect(result.warnings[0]?.code).toBe("unsupported_route_mode");
  });

  it("does not add route legs between activities at the same place", () => {
    const result = sequenceDayByRoute(
      [
        activity({ id: "a", placeId: "place-a", sequence: 0 }),
        activity({ id: "b", placeId: "place-a", sequence: 1 }),
      ],
      { entries: [] },
      { mode: "walk" },
    );
    expect(result.legs).toHaveLength(0);
    expect(result.missingTransitions).toHaveLength(0);
  });

  it("marks a transition without a destination place as insufficient data", () => {
    const result = sequenceDayByRoute(
      [
        activity({ id: "a", placeId: "place-a", sequence: 0 }),
        activity({ id: "b", placeId: null, sequence: 1 }),
      ],
      { entries: [] },
      { mode: "walk" },
    );
    expect(result.legs).toHaveLength(0);
    expect(result.missingTransitions).toHaveLength(1);
    expect(result.missingTransitions[0]?.toPlaceId).toBeNull();
    expect(result.warnings[0]?.code).toBe("insufficient_data");
  });

  it("accepts only a single day's activities", () => {
    expect(() =>
      sequenceDayByRoute(
        [
          activity({ id: "a", dayNumber: 1 }),
          activity({ id: "b", dayNumber: 2 }),
        ],
        { entries: [] },
        { mode: "walk" },
      ),
    ).toThrow(/one day at a time/);
  });
});
