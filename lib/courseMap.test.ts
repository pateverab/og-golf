import { describe, expect, it } from "vitest";
import { buildBackup } from "./backup";
import { migrateCourse, migrateCourses } from "./tees";
import {
  ARRAYANES_MAP_SEED,
  QUITO_MAP_SEED,
  holeHasGreen,
  normalizeCourseMap,
  seedCourseMapIfNeeded,
  upsertHoleMap,
} from "./courseMap";
import { seedBagIfNeeded, seedPatricioBag } from "./bag";
import type { Course, Player } from "./types";

const now = "2026-12-29T12:00:00.000Z";

const legacy = (name: string): Course => ({
  id: "c1",
  name,
  location: "Quito",
  createdAt: now,
  holes: Array.from({ length: 18 }, (_, i) => ({ number: i + 1, par: 4 })),
});

describe("course map back-compat", () => {
  it("loads a legacy course with no map fields", () => {
    const c = normalizeCourseMap(legacy("Home course"));
    expect(c.center).toBeUndefined();
    expect(c.holeMaps).toBeUndefined();
    expect(holeHasGreen(c, 1)).toBe(false);
  });

  it("seeds verified Quito and Arrayanes centers and hole maps from the presets", () => {
    const q = seedCourseMapIfNeeded(legacy("Quito Tenis y Golf Club"));
    const a = seedCourseMapIfNeeded(legacy("Arrayanes Country Club"));
    expect(q.center).toEqual(QUITO_MAP_SEED.center);
    expect(q.elevationM).toBe(2700);
    expect(q.holeMaps).toHaveLength(18);
    expect(q.holeMaps![0].green).toEqual({ lat: -0.094665, lng: -78.497012 });
    expect(a.center).toEqual(ARRAYANES_MAP_SEED.center);
    expect(a.elevationM).toBe(2340);
    expect(a.holeMaps).toHaveLength(18);
    expect(a.holeMaps![0].tee).toEqual({ lat: -0.156909, lng: -78.385318 });
  });

  it("does not overwrite a user-edited center, elevation, or hole", () => {
    const edited = {
      ...legacy("Quito Tenis y Golf Club"),
      center: { lat: -0.1, lng: -78.5 },
      elevationM: 2650,
      holeMaps: [{ holeNumber: 1, tee: { lat: -0.2, lng: -78.4 }, green: { lat: -0.21, lng: -78.41 } }],
    };
    const seeded = seedCourseMapIfNeeded(edited);
    expect(seeded.center).toEqual(edited.center);
    expect(seeded.elevationM).toBe(2650);
    expect(seeded.holeMaps!.find((h) => h.holeNumber === 1)?.green).toEqual({ lat: -0.21, lng: -78.41 });
    expect(seeded.holeMaps).toHaveLength(18);
  });

  it("migrateCourses seeds map fields on known courses and leaves others alone", () => {
    const { courses } = migrateCourses([legacy("Quito Tenis y Golf Club"), legacy("Other")]);
    expect(courses[0].center).toEqual(QUITO_MAP_SEED.center);
    expect(courses[1].center).toBeUndefined();
  });

  it("round-trips hole maps and bag through a backup JSON trip", () => {
    let course = migrateCourse(legacy("Quito Tenis y Golf Club"));
    course = upsertHoleMap(course, {
      holeNumber: 1,
      tee: { lat: -0.099, lng: -78.496 },
      green: { lat: -0.098, lng: -78.496 },
      greenFront: { lat: -0.0981, lng: -78.496 },
      greenBack: { lat: -0.0979, lng: -78.496 },
    });
    const player: Player = {
      id: "p1",
      name: "Patricio",
      handicap: 36,
      bag: seedPatricioBag(),
      updatedAt: now,
    };
    const backup = JSON.parse(JSON.stringify(buildBackup([course], [player], [])));
    expect(backup.courses[0].holeMaps[0].green.lat).toBe(-0.098);
    expect(backup.players[0].bag).toHaveLength(13);
    expect(backup.players[0].bag[0].id).toBe(player.bag![0].id);
    const restored = migrateCourses(backup.courses).courses[0];
    expect(holeHasGreen(restored, 1)).toBe(true);
    expect(restored.holeMaps![0].tee).toEqual({ lat: -0.099, lng: -78.496 });
  });
});

describe("bag seeding", () => {
  it("seeds 13 clubs when Me has no bag, and leaves an existing bag alone", () => {
    const me: Player = { id: "me", name: "Patricio", handicap: 36, updatedAt: now };
    const seeded = seedBagIfNeeded([me], "me");
    expect(seeded[0].bag).toHaveLength(13);
    expect(seeded[0].bag!.map((c) => c.label)).toContain("50° Callaway XR (A)");
    expect(seeded[0].bag!.map((c) => c.label)).toContain("50° Ping");
    expect(seeded[0].bag!.find((c) => c.label === "XR 7 iron")?.loft).toBeUndefined();
    const again = seedBagIfNeeded(seeded, "me");
    expect(again).toBe(seeded);
    expect(again[0].bag![0].id).toBe(seeded[0].bag![0].id);
  });
});
