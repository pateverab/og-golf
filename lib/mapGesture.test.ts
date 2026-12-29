import { describe, expect, it } from "vitest";
import { isShortMapTap, moveMapTap, startMapTap } from "./mapGesture";
import { holeSetupView } from "./courseMap";
import type { Course } from "./types";

describe("map tap vs pinch", () => {
  it("accepts a short still tap", () => {
    const g = startMapTap(10, 10, 1000);
    expect(isShortMapTap(g, 1200)).toBe(true);
  });

  it("rejects a drag or pinch", () => {
    let g = startMapTap(10, 10, 1000);
    g = moveMapTap(g, 40, 12, 1);
    expect(isShortMapTap(g, 1100)).toBe(false);
    g = startMapTap(10, 10, 1000);
    g = moveMapTap(g, 10, 10, 2);
    expect(isShortMapTap(g, 1100)).toBe(false);
  });
});

describe("hole setup camera", () => {
  const course: Course = {
    id: "c",
    name: "Quito Tenis y Golf Club",
    location: "Quito",
    createdAt: "2026-12-29T00:00:00.000Z",
    holes: [
      { number: 1, par: 4 },
      { number: 2, par: 3 },
    ],
    center: { lat: -0.09861, lng: -78.49633 },
    holeMaps: [
      {
        holeNumber: 1,
        tee: { lat: -0.099, lng: -78.496 },
        green: { lat: -0.098, lng: -78.496 },
      },
    ],
  };

  it("centers an empty next hole on the previous green", () => {
    const view = holeSetupView(course, 2, 1);
    expect(view.center).toEqual({ lat: -0.098, lng: -78.496 });
    expect(view.fit).toBeUndefined();
  });

  it("fits tee and green when the hole already has markers", () => {
    const view = holeSetupView(course, 1, null);
    expect(view.fit).toHaveLength(2);
  });
});
