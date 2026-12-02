import { describe, expect, it, vi } from "vitest";

const { setWorkerUrl } = vi.hoisted(() => ({ setWorkerUrl: vi.fn() }));

vi.mock("maplibre-gl", () => ({
  setWorkerUrl,
  Map: class {},
  NavigationControl: class {},
  Popup: class {},
  Marker: class {},
  LngLatBounds: class {},
}));

describe("MapLibre worker setup", () => {
  it("registers the bundled MapLibre worker before creating maps", async () => {
    await import("@/components/maps/maplibre-trip-map");
    expect(setWorkerUrl).toHaveBeenCalledOnce();
    expect(setWorkerUrl.mock.calls[0]?.[0]).toContain(
      "maplibre-gl-worker.mjs",
    );
  });
});
