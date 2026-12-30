import type { Course, HoleMap, LatLng } from "./types";
import { isLatLng } from "./geo";
import { findSeedForCourseName } from "./tees";
import { courseMapPresetForName, presetHoleMap } from "./courseMapPresets";

/**
 * Public course centers (OpenStreetMap / Course Recon) and DEM elevations
 * (Open-Meteo / Open-Elevation). Editable after seed. Hole maps stay empty
 * until the golfer taps tees and greens.
 */
export const QUITO_MAP_SEED = {
  center: { lat: -0.09861, lng: -78.49633 } satisfies LatLng,
  elevationM: 2700,
};
export const ARRAYANES_MAP_SEED = {
  center: { lat: -0.15604, lng: -78.38549 } satisfies LatLng,
  elevationM: 2340,
};

export function mapSeedForCourseName(name: string): { center: LatLng; elevationM: number } | null {
  const seed = findSeedForCourseName(name);
  if (!seed) return null;
  if (seed.matchKeys.some((k) => k.includes("quito"))) return QUITO_MAP_SEED;
  if (seed.matchKeys.some((k) => k.includes("arrayanes"))) return ARRAYANES_MAP_SEED;
  return null;
}

export function storedHoleMap(course: Course, holeNumber: number): HoleMap | undefined {
  return course.holeMaps?.find((h) => h.holeNumber === holeNumber);
}

/** User-set hole wins. Otherwise the built-in preset for this course name. */
export function holeMapFor(course: Course, holeNumber: number): HoleMap | undefined {
  const stored = storedHoleMap(course, holeNumber);
  if (holeHasMarkers(stored)) return stored;
  return presetHoleMap(course.name, holeNumber) ?? stored;
}

export function holeUsesPreset(course: Course, holeNumber: number): boolean {
  return !holeHasMarkers(storedHoleMap(course, holeNumber)) && Boolean(presetHoleMap(course.name, holeNumber));
}

export function holeHasMarkers(hole: HoleMap | undefined): boolean {
  if (!hole) return false;
  return Boolean(hole.tee || hole.green || hole.greenFront || hole.greenBack || (hole.tees && Object.keys(hole.tees).length));
}

/** Best point to stand in for a hole: green, then front/back, then tee. */
export function holeAnchor(hole: HoleMap | undefined): LatLng | null {
  if (!hole) return null;
  if (hole.green && isLatLng(hole.green)) return hole.green;
  if (hole.greenFront && isLatLng(hole.greenFront)) return hole.greenFront;
  if (hole.greenBack && isLatLng(hole.greenBack)) return hole.greenBack;
  if (hole.tee && isLatLng(hole.tee)) return hole.tee;
  const firstTee = hole.tees ? Object.values(hole.tees).find(isLatLng) : undefined;
  return firstTee ?? null;
}

export interface HoleSetupView {
  center: LatLng;
  /** When set, fit these points and keep the golfer's zoom only as a max. */
  fit?: LatLng[];
}

/**
 * Camera for hole-map setup. A hole that already has markers fits those
 * points. An empty next hole centers on the previous hole's green (the next
 * tee is usually right beside it) and keeps the current zoom.
 */
export function holeSetupView(
  course: Course,
  holeNumber: number,
  previousHoleNumber?: number | null
): HoleSetupView {
  const hole = holeMapFor(course, holeNumber);
  if (holeHasMarkers(hole)) {
    const pts = [hole?.tee, hole?.green, hole?.greenFront, hole?.greenBack].filter(isLatLng);
    const teeSet = hole?.tees ? Object.values(hole.tees).filter(isLatLng) : [];
    const fit = [...pts, ...teeSet];
    const center = holeAnchor(hole) ?? courseMapCenter(course);
    return fit.length >= 2 ? { center, fit } : { center };
  }
  if (previousHoleNumber != null) {
    const prev = holeAnchor(holeMapFor(course, previousHoleNumber));
    if (prev) return { center: prev };
  }
  return { center: courseMapCenter(course) };
}

export function holeHasGreen(course: Course, holeNumber: number): boolean {
  const hole = holeMapFor(course, holeNumber);
  return Boolean(hole?.green && isLatLng(hole.green));
}

export function mappedHoleCount(course: Course): number {
  return (course.holeMaps ?? []).filter((h) => h.green && isLatLng(h.green)).length;
}

function cleanPoint(value: unknown): LatLng | undefined {
  return isLatLng(value) ? { lat: value.lat, lng: value.lng } : undefined;
}

export function normalizeHoleMap(raw: unknown): HoleMap | null {
  if (!raw || typeof raw !== "object") return null;
  const h = raw as HoleMap;
  if (!Number.isInteger(h.holeNumber) || h.holeNumber < 1 || h.holeNumber > 18) return null;
  const next: HoleMap = { holeNumber: h.holeNumber };
  const tee = cleanPoint(h.tee);
  const green = cleanPoint(h.green);
  const front = cleanPoint(h.greenFront);
  const back = cleanPoint(h.greenBack);
  if (tee) next.tee = tee;
  if (green) next.green = green;
  if (front) next.greenFront = front;
  if (back) next.greenBack = back;
  if (h.tees && typeof h.tees === "object") {
    const tees: Record<string, LatLng> = {};
    for (const [id, pt] of Object.entries(h.tees)) {
      const cleaned = cleanPoint(pt);
      if (cleaned) tees[id] = cleaned;
    }
    if (Object.keys(tees).length) next.tees = tees;
  }
  return next;
}

export function normalizeCourseMap(course: Course): Course {
  const center = cleanPoint(course.center);
  const elevationOk =
    typeof course.elevationM === "number" && Number.isFinite(course.elevationM) && course.elevationM > 0;
  const maps = Array.isArray(course.holeMaps)
    ? course.holeMaps.map(normalizeHoleMap).filter((h): h is HoleMap => h !== null)
    : undefined;
  const centerSame = center
    ? Boolean(course.center && course.center.lat === center.lat && course.center.lng === center.lng)
    : course.center === undefined;
  const elevSame = elevationOk ? true : course.elevationM === undefined;
  const mapsSame =
    maps === undefined
      ? course.holeMaps === undefined
      : maps.length === (course.holeMaps?.length ?? -1) &&
        maps.every((h, i) => JSON.stringify(h) === JSON.stringify(course.holeMaps![i]));
  if (centerSame && elevSame && mapsSame) return course;
  const next: Course = { ...course };
  if (center) next.center = center;
  else delete next.center;
  if (elevationOk) next.elevationM = course.elevationM;
  else delete next.elevationM;
  if (maps && maps.length) next.holeMaps = maps;
  else delete next.holeMaps;
  return next;
}

/**
 * Fill missing hole maps from a built-in preset. A hole the golfer already
 * marked is left alone. Also sets the course center when it is missing.
 */
export function applyCourseMapPreset(course: Course): Course {
  const preset = courseMapPresetForName(course.name);
  if (!preset || preset.holeMaps.length === 0) return course;
  let next = course;
  if (!course.center) next = { ...next, center: { ...preset.center } };
  const holeMaps = [...(next.holeMaps ?? [])];
  let changed = next !== course;
  for (const presetHole of preset.holeMaps) {
    const existing = holeMaps.find((h) => h.holeNumber === presetHole.holeNumber);
    // Earlier Quito preset put hole 17's tee on the wrong side of the pond.
    // Replace only that exact old point; a tee the golfer moved stays put.
    if (
      presetHole.holeNumber === 17 &&
      existing?.tee?.lat === -0.100576 &&
      existing?.tee?.lng === -78.492929 &&
      presetHole.tee
    ) {
      const idx = holeMaps.findIndex((h) => h.holeNumber === 17);
      holeMaps[idx] = { ...existing, tee: { ...presetHole.tee } };
      changed = true;
      continue;
    }
    if (holeHasMarkers(existing)) continue;
    const idx = holeMaps.findIndex((h) => h.holeNumber === presetHole.holeNumber);
    if (idx >= 0) holeMaps[idx] = { ...presetHole };
    else holeMaps.push({ ...presetHole });
    changed = true;
  }
  if (!changed) return course;
  holeMaps.sort((a, b) => a.holeNumber - b.holeNumber);
  return { ...next, holeMaps };
}

/** Seed center + elevation on known Quito courses when those fields are absent. */
export function seedCourseMapIfNeeded(course: Course): Course {
  const seed = mapSeedForCourseName(course.name);
  let next = course;
  if (seed) {
    if (!course.center) next = { ...next, center: { ...seed.center } };
    if (course.elevationM == null) next = { ...next, elevationM: seed.elevationM };
  }
  return applyCourseMapPreset(next);
}

export function upsertHoleMap(course: Course, hole: HoleMap): Course {
  const cleaned = normalizeHoleMap(hole);
  if (!cleaned) return course;
  const rest = (course.holeMaps ?? []).filter((h) => h.holeNumber !== cleaned.holeNumber);
  const holeMaps = [...rest, cleaned].sort((a, b) => a.holeNumber - b.holeNumber);
  return { ...course, holeMaps };
}

export function withCourseCenter(course: Course, center: LatLng): Course {
  if (!isLatLng(center)) return course;
  return { ...course, center: { lat: center.lat, lng: center.lng } };
}

export function withCourseElevation(course: Course, elevationM: number | undefined): Course {
  const next = { ...course };
  if (elevationM == null || !Number.isFinite(elevationM) || elevationM <= 0) delete next.elevationM;
  else next.elevationM = elevationM;
  return next;
}

/** Fallback map center: stored center, else Quito city, so setup can start. */
export const QUITO_CITY_CENTER: LatLng = { lat: -0.1807, lng: -78.4678 };

export function courseMapCenter(course: Course): LatLng {
  if (course.center && isLatLng(course.center)) return course.center;
  return mapSeedForCourseName(course.name)?.center ?? QUITO_CITY_CENTER;
}
