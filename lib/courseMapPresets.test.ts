import { describe, expect, it } from "vitest";
import { ARRAYANES_MAP_PRESET, courseMapPresetForName, presetHoleMap, QUITO_TENIS_MAP_PRESET } from "./courseMapPresets";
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
    expect(courseMapPresetForName("Los Cerros")).toBeNull();
  });

  it("matches Arrayanes by normalized name", () => {
    expect(courseMapPresetForName("Arrayanes Country Club")?.id).toBe("arrayanes");
    expect(courseMapPresetForName("ARRAYANES")?.id).toBe("arrayanes");
    expect(courseMapPresetForName("Club Arrayanes Puembo")?.id).toBe("arrayanes");
    expect(ARRAYANES_MAP_PRESET.holeMaps).toHaveLength(18);
    expect(ARRAYANES_MAP_PRESET.center).toEqual({ lat: -0.15604, lng: -78.38549 });
    expect(presetHoleMap("Arrayanes Country Club", 1)?.tee).toEqual({ lat: -0.156909, lng: -78.385318 });
    const userGreen = { lat: -0.15, lng: -78.38 };
    const withUser = course("Arrayanes Country Club", [
      { holeNumber: 1, tee: { lat: -0.151, lng: -78.381 }, green: userGreen },
    ]);
    expect(holeMapFor(withUser, 1)?.green).toEqual(userGreen);
    expect(holeMapFor(withUser, 2)?.green).toEqual(presetHoleMap("Arrayanes Country Club", 2)?.green);
  });

  it("loads 18 Quito holes", () => {
    expect(QUITO_TENIS_MAP_PRESET.holeMaps).toHaveLength(18);
    expect(presetHoleMap("Quito Tenis y Golf Club", 1)?.tee).toEqual({ lat: -0.098162, lng: -78.496775 });
    expect(presetHoleMap("Quito Tenis y Golf Club", 17)?.tee).toEqual({ lat: -0.100417, lng: -78.492462 });
    expect(presetHoleMap("Quito Tenis y Golf Club", 17)?.green).toEqual({ lat: -0.095979, lng: -78.493589 });
  });

  it("replaces the old hole 17 preset tee and leaves a user-moved tee alone", () => {
    const old = course("Quito Tenis y Golf Club", [
      {
        holeNumber: 17,
        tee: { lat: -0.100576, lng: -78.492929 },
        green: { lat: -0.095979, lng: -78.493589 },
      },
    ]);
    expect(applyCourseMapPreset(old).holeMaps!.find((h) => h.holeNumber === 17)?.tee).toEqual({
      lat: -0.100417,
      lng: -78.492462,
    });
    const moved = course("Quito Tenis y Golf Club", [
      { holeNumber: 17, tee: { lat: -0.1004, lng: -78.4924 }, green: { lat: -0.095979, lng: -78.493589 } },
    ]);
    expect(applyCourseMapPreset(moved).holeMaps!.find((h) => h.holeNumber === 17)?.tee).toEqual({
      lat: -0.1004,
      lng: -78.4924,
    });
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
