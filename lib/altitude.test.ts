import { describe, expect, it } from "vitest";
import { altitudeBoostPercent, altitudeFactor, playsLikeYards } from "./altitude";
import { suggestClub, seedPatricioBag } from "./bag";

describe("Titleist altitude adjustment", () => {
  it("is 1 at sea level or unknown elevation", () => {
    expect(altitudeFactor(0)).toBe(1);
    expect(altitudeFactor(null)).toBe(1);
    expect(playsLikeYards(150, 0)).toBe(150);
  });

  it("adds about 9–10% in Quito elevations", () => {
    const quito = altitudeBoostPercent(2700);
    const arrayanes = altitudeBoostPercent(2340);
    expect(quito).toBeGreaterThan(9);
    expect(quito).toBeLessThan(11.5);
    expect(arrayanes).toBeGreaterThan(8);
    expect(arrayanes).toBeLessThan(10.5);
  });

  it("shortens the club needed for a GPS distance", () => {
    expect(playsLikeYards(165, 2700)).toBeLessThan(165);
    expect(playsLikeYards(165, 2700)).toBeGreaterThan(145);
  });
});

describe("club hint selection", () => {
  const bag = seedPatricioBag().map((c) => {
    const carries: Record<string, number> = {
      "Callaway Elyte Max Fast 12°": 230,
      "Callaway XR 3W 16.5°": 210,
      "XR 4H": 190,
      "XR 5H": 180,
      "XR 6 iron": 165,
      "XR 7 iron": 150,
      "XR 8 iron": 140,
      "XR 9 iron": 130,
      "XR PW 44°": 115,
      "50° Callaway XR (A)": 100,
      "50° Ping": 95,
      "SW 55°": 80,
    };
    return carries[c.label] ? { ...c, carryManual: carries[c.label] } : c;
  });

  it("picks the shortest club whose carry covers the plays-like distance", () => {
    // 150 GPS yards at 2700 m plays like ~136, so 8 iron (140) covers, 9 iron (130) does not.
    const club = suggestClub(150, bag, 2700);
    expect(club?.label).toBe("XR 8 iron");
  });

  it("uses GPS yards when elevation is missing", () => {
    const club = suggestClub(150, bag, null);
    expect(club?.label).toBe("XR 7 iron");
  });

  it("suggests from Patricio's default carries", () => {
    // 150 GPS yards at 2700 m plays like ~136, so XR 6 iron (140) covers, XR 7 iron (130) does not.
    const club = suggestClub(150, seedPatricioBag(), 2700);
    expect(club?.label).toBe("XR 6 iron");
  });

  it("returns null when no club has a carry", () => {
    const bag = seedPatricioBag().map((c) => ({ ...c, carryManual: undefined }));
    expect(suggestClub(150, bag, 2700)).toBeNull();
  });

  it("never suggests the putter", () => {
    const club = suggestClub(20, bag, 0);
    expect(club?.type).not.toBe("putter");
  });
});
