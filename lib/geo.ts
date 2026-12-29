import type { HoleMap, LatLng } from "./types";

/** Mean Earth radius in metres (WGS84 sphere used for golf yardages). */
export const EARTH_RADIUS_M = 6_371_000;
export const METERS_PER_YARD = 0.9144;
/** Hide or grey live yardages when GPS accuracy is worse than this. */
export const GPS_ACCURACY_LIMIT_M = 25;

export function isLatLng(value: unknown): value is LatLng {
  if (!value || typeof value !== "object") return false;
  const p = value as LatLng;
  return (
    typeof p.lat === "number" &&
    typeof p.lng === "number" &&
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lng) &&
    p.lat >= -90 &&
    p.lat <= 90 &&
    p.lng >= -180 &&
    p.lng <= 180
  );
}

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in metres. */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function metersToYards(meters: number): number {
  return meters / METERS_PER_YARD;
}

/** Distance in whole yards (nearest yard). */
export function yardsBetween(a: LatLng, b: LatLng): number {
  return Math.round(metersToYards(haversineMeters(a, b)));
}

export interface GreenYardages {
  front: number;
  center: number;
  back: number;
}

/**
 * Front / center / back from a position to the hole's green points.
 * Missing front or back falls back to the green center so a hole with only
 * a center still shows three numbers.
 */
export function greenYardages(from: LatLng, hole: HoleMap): GreenYardages | null {
  if (!hole.green || !isLatLng(hole.green) || !isLatLng(from)) return null;
  const center = yardsBetween(from, hole.green);
  const front = hole.greenFront && isLatLng(hole.greenFront) ? yardsBetween(from, hole.greenFront) : center;
  const back = hole.greenBack && isLatLng(hole.greenBack) ? yardsBetween(from, hole.greenBack) : center;
  return { front, center, back };
}

export function gpsAccuracyPoor(accuracyM: number | null | undefined): boolean {
  return accuracyM == null || !Number.isFinite(accuracyM) || accuracyM > GPS_ACCURACY_LIMIT_M;
}

/** Tee used for this hole: the round's tee set if mapped, else the default tee. */
export function teePointForHole(hole: HoleMap | undefined, teeId?: string | null): LatLng | null {
  if (!hole) return null;
  if (teeId && hole.tees?.[teeId] && isLatLng(hole.tees[teeId])) return hole.tees[teeId];
  if (hole.tee && isLatLng(hole.tee)) return hole.tee;
  const first = hole.tees ? Object.values(hole.tees).find(isLatLng) : undefined;
  return first ?? null;
}
