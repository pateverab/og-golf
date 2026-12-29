import { describe, expect, it } from "vitest";
import { courseMapPresetForName, presetHoleMap, QUITO_TENIS_MAP_PRESET } from "./courseMapPresets";
import { applyCourseMapPreset, holeMapFor } from "./courseMap";
import type { Course } from "./types";

const course = (name: string, holeMaps?: Course["holeMaps"]): Course => ({
  id: "c1",
  name,
  location: "Quito",
  createdAt: "2026-12-29T00:00:00.000Z",
  holes: Array.from({ length: 18 }, (_, i) => ({ number: i + 1, par: 4 })),
  holeMaps,
});

describe("course map preset matching", () => {
  it("matches Quito names without accents or case", () => {
    expect(courseMapPresetForName("Quito Tenis y Golf Club")?.id).toBe("quito-tenis");
    expect(courseMapPresetForName("QUITO TENNIS")?.id).toBe("quito-tenis");
    expect(courseMapPresetForName("Quito Golf")?.id).toBe("quito-tenis");
    expect(courseMapPresetForName("Arrayanes Country Club")?.holeMaps).toEqual([]);
    expect(courseMapPresetForName("Los Cerros")).toBeNull();
  });

  it("loads 18 Quito holes", () => {
    expect(QUITO_TENIS_MAP_PRESET.holeMaps).toHaveLength(18);
    expect(presetHoleMap("Quito Tenis y Golf Club", 1)?.tee).toEqual({ lat: -0.098162, lng: -78.496775 });
  });

  it("lets a user-set hole win over the preset", () => {
    const userGreen = { lat: -0.09, lng: -78.49 };
    const withUser = course("Quito Tenis y Golf Club", [
      { holeNumber: 1, tee: { lat: -0.091, lng: -78.491 }, green: userGreen },
    ]);
    expect(holeMapFor(withUser, 1)?.green).toEqual(userGreen);
    expect(holeMapFor(withUser, 2)?.green).toEqual(presetHoleMap("Quito Tenis y Golf Club", 2)?.green);
    const applied = applyCourseMapPreset(withUser);
    expect(applied.holeMaps!.find((h) => h.holeNumber === 1)?.green).toEqual(userGreen);
    expect(applied.holeMaps).toHaveLength(18);
  });
});
