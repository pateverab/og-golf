import { describe, expect, it } from "vitest";
import {
  GPS_ACCURACY_LIMIT_M,
  gpsAccuracyPoor,
  greenYardages,
  haversineMeters,
  metersToYards,
  yardsBetween,
} from "./geo";
import type { HoleMap } from "./types";

const quito: { lat: number; lng: number } = { lat: -0.09861, lng: -78.49633 };

describe("haversine yards", () => {
  it("is 0 for the same point", () => {
    expect(haversineMeters(quito, quito)).toBe(0);
    expect(yardsBetween(quito, quito)).toBe(0);
  });

  it("converts metres to yards", () => {
    expect(metersToYards(0.9144)).toBeCloseTo(1, 6);
    expect(metersToYards(91.44)).toBeCloseTo(100, 6);
  });

  it("matches a known Quito hop of about 111 yards north", () => {
    // 0.001 deg latitude ≈ 111.2 m ≈ 121.6 yd
    const north = { lat: quito.lat + 0.001, lng: quito.lng };
    const yards = yardsBetween(quito, north);
    expect(yards).toBeGreaterThanOrEqual(120);
    expect(yards).toBeLessThanOrEqual(123);
  });
});

describe("front / center / back", () => {
  const hole: HoleMap = {
    holeNumber: 1,
    green: { lat: quito.lat + 0.0012, lng: quito.lng },
    greenFront: { lat: quito.lat + 0.00105, lng: quito.lng },
    greenBack: { lat: quito.lat + 0.00135, lng: quito.lng },
  };

  it("returns front < center < back when those points are set", () => {
    const y = greenYardages(quito, hole)!;
    expect(y.front).toBeLessThan(y.center);
    expect(y.center).toBeLessThan(y.back);
    expect(y.center).toBe(yardsBetween(quito, hole.green!));
  });

  it("falls back front and back to center when those points are missing", () => {
    const y = greenYardages(quito, { holeNumber: 1, green: hole.green })!;
    expect(y.front).toBe(y.center);
    expect(y.back).toBe(y.center);
  });

  it("returns null without a green center", () => {
    expect(greenYardages(quito, { holeNumber: 1, tee: quito })).toBeNull();
  });
});

describe("GPS accuracy gate", () => {
  it("treats missing or worse than ~25 m as poor", () => {
    expect(gpsAccuracyPoor(null)).toBe(true);
    expect(gpsAccuracyPoor(GPS_ACCURACY_LIMIT_M)).toBe(false);
    expect(gpsAccuracyPoor(GPS_ACCURACY_LIMIT_M + 0.1)).toBe(true);
    expect(gpsAccuracyPoor(8)).toBe(false);
  });
});
