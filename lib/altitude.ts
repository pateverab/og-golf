/**
 * Titleist altitude rule of thumb: about 0.116% more carry per 100 ft of
 * elevation. Used only as a labelled club-hint estimate. Wind is not included.
 */
export const TITLEIST_PCT_PER_100_FT = 0.116;
export const FEET_PER_METER = 3.280839895;

export function metersToFeet(meters: number): number {
  return meters * FEET_PER_METER;
}

/** Carry multiplier at this elevation (1 at sea level). */
export function altitudeFactor(elevationM: number | null | undefined): number {
  if (elevationM == null || !Number.isFinite(elevationM) || elevationM <= 0) return 1;
  const hundredsOfFeet = metersToFeet(elevationM) / 100;
  return 1 + hundredsOfFeet * (TITLEIST_PCT_PER_100_FT / 100);
}

/** Percent farther the ball flies at this elevation, e.g. 10.3 for ~2,700 m. */
export function altitudeBoostPercent(elevationM: number | null | undefined): number {
  return (altitudeFactor(elevationM) - 1) * 100;
}

/**
 * Sea-level carry needed to cover `gpsYards` at this elevation.
 * Club hints compare bag carries against this number.
 */
export function playsLikeYards(gpsYards: number, elevationM: number | null | undefined): number {
  const factor = altitudeFactor(elevationM);
  if (factor <= 0) return gpsYards;
  return gpsYards / factor;
}
