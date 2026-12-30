import type { HoleMap, LatLng } from "./types";
import { normalizeName } from "./tees";

/**
 * Built-in hole maps. Add a new course by appending to COURSE_MAP_PRESETS.
 * Arrayanes uses the same matcher and the same user-set-hole rule.
 *
 * Quito Tenis sources: GolfTraxx per-hole GPS, checked against Esri World
 * Imagery and GolfCore traced greens. Holes 3, 4, 8, 11, 12 and 17 are
 * medium confidence.
 */
export interface CourseMapPreset {
  id: string;
  matchKeys: string[];
  center: LatLng;
  holeMaps: HoleMap[];
  source: string;
}

const QUITO_TENIS_HOLES: HoleMap[] = [
  { holeNumber: 1, tee: { lat: -0.098162, lng: -78.496775 }, green: { lat: -0.094665, lng: -78.497012 }, greenFront: { lat: -0.09474, lng: -78.497007 }, greenBack: { lat: -0.094517, lng: -78.497022 } },
  { holeNumber: 2, tee: { lat: -0.094415, lng: -78.497222 }, green: { lat: -0.093704, lng: -78.495451 }, greenFront: { lat: -0.093722, lng: -78.495495 }, greenBack: { lat: -0.093659, lng: -78.495338 } },
  { holeNumber: 3, tee: { lat: -0.094061, lng: -78.495833 }, green: { lat: -0.094453, lng: -78.491296 }, greenFront: { lat: -0.094443, lng: -78.491413 }, greenBack: { lat: -0.094464, lng: -78.491174 } },
  { holeNumber: 4, tee: { lat: -0.09334, lng: -78.490333 }, green: { lat: -0.096049, lng: -78.490137 }, greenFront: { lat: -0.09598, lng: -78.490142 }, greenBack: { lat: -0.096137, lng: -78.490131 } },
  { holeNumber: 5, tee: { lat: -0.095666, lng: -78.48946 }, green: { lat: -0.098932, lng: -78.490818 }, greenFront: { lat: -0.098885, lng: -78.490798 }, greenBack: { lat: -0.099018, lng: -78.490854 } },
  { holeNumber: 6, tee: { lat: -0.098998, lng: -78.491268 }, green: { lat: -0.097387, lng: -78.49075 }, greenFront: { lat: -0.097503, lng: -78.490787 }, greenBack: { lat: -0.097273, lng: -78.490713 } },
  { holeNumber: 7, tee: { lat: -0.097032, lng: -78.490565 }, green: { lat: -0.094958, lng: -78.493011 }, greenFront: { lat: -0.095014, lng: -78.492945 }, greenBack: { lat: -0.09487, lng: -78.493115 } },
  { holeNumber: 8, tee: { lat: -0.094725, lng: -78.491559 }, green: { lat: -0.094541, lng: -78.496457 }, greenFront: { lat: -0.094547, lng: -78.496296 }, greenBack: { lat: -0.094538, lng: -78.496532 } },
  { holeNumber: 9, tee: { lat: -0.094421, lng: -78.49676 }, green: { lat: -0.097858, lng: -78.496367 }, greenFront: { lat: -0.097695, lng: -78.496385 }, greenBack: { lat: -0.097982, lng: -78.496352 } },
  { holeNumber: 10, tee: { lat: -0.098076, lng: -78.496104 }, green: { lat: -0.095048, lng: -78.494264 }, greenFront: { lat: -0.09513, lng: -78.494314 }, greenBack: { lat: -0.094923, lng: -78.494188 } },
  { holeNumber: 11, tee: { lat: -0.094651, lng: -78.49417 }, green: { lat: -0.09868, lng: -78.491526 }, greenFront: { lat: -0.09862, lng: -78.491565 }, greenBack: { lat: -0.09875, lng: -78.49148 } },
  { holeNumber: 12, tee: { lat: -0.097659, lng: -78.49215 }, green: { lat: -0.100054, lng: -78.491113 }, greenFront: { lat: -0.099937, lng: -78.491164 }, greenBack: { lat: -0.100166, lng: -78.491065 } },
  { holeNumber: 13, tee: { lat: -0.099913, lng: -78.490635 }, green: { lat: -0.101334, lng: -78.491298 }, greenFront: { lat: -0.101206, lng: -78.491238 }, greenBack: { lat: -0.101438, lng: -78.491346 } },
  { holeNumber: 14, tee: { lat: -0.101639, lng: -78.491408 }, green: { lat: -0.102854, lng: -78.494638 }, greenFront: { lat: -0.102834, lng: -78.494584 }, greenBack: { lat: -0.102902, lng: -78.494767 } },
  { holeNumber: 15, tee: { lat: -0.102027, lng: -78.495288 }, green: { lat: -0.101133, lng: -78.491693 }, greenFront: { lat: -0.101157, lng: -78.491787 }, greenBack: { lat: -0.101109, lng: -78.491593 } },
  { holeNumber: 16, tee: { lat: -0.100655, lng: -78.491173 }, green: { lat: -0.100714, lng: -78.492699 }, greenFront: { lat: -0.100711, lng: -78.492614 }, greenBack: { lat: -0.100721, lng: -78.492867 } },
  { holeNumber: 17, tee: { lat: -0.100417, lng: -78.492462 }, green: { lat: -0.095979, lng: -78.493589 }, greenFront: { lat: -0.096092, lng: -78.493573 }, greenBack: { lat: -0.095895, lng: -78.493601 } },
  { holeNumber: 18, tee: { lat: -0.095431, lng: -78.493616 }, green: { lat: -0.098026, lng: -78.49575 }, greenFront: { lat: -0.097905, lng: -78.49565 }, greenBack: { lat: -0.098118, lng: -78.495825 } },
];

export const QUITO_TENIS_MAP_PRESET: CourseMapPreset = {
  id: "quito-tenis",
  matchKeys: ["quito tenis", "quito tennis", "quito golf"],
  center: { lat: -0.09861, lng: -78.49633 },
  holeMaps: QUITO_TENIS_HOLES,
  source: "GolfTraxx + GolfCore + Esri check; holes 3, 4, 8, 11, 12, 17 medium confidence",
};

/**
 * Arrayanes sources: GolfTraxx per-hole GPS + GolfCore traced greens + Esri check.
 * Medium-confidence holes 1, 3, 6, 9, 12, 15, 17. Hole 17 tee length is
 * unconfirmed (194 vs 154 yd on cards).
 */
const ARRAYANES_HOLES: HoleMap[] = [
  { holeNumber: 1, tee: { lat: -0.156909, lng: -78.385318 }, green: { lat: -0.159897, lng: -78.384321 }, greenFront: { lat: -0.159806, lng: -78.384389 }, greenBack: { lat: -0.16, lng: -78.384243 } },
  { holeNumber: 2, tee: { lat: -0.160341, lng: -78.383495 }, green: { lat: -0.16286, lng: -78.38286 }, greenFront: { lat: -0.162763, lng: -78.382847 }, greenBack: { lat: -0.162943, lng: -78.382871 } },
  { holeNumber: 3, tee: { lat: -0.162845, lng: -78.383104 }, green: { lat: -0.160865, lng: -78.387372 }, greenFront: { lat: -0.160915, lng: -78.387225 }, greenBack: { lat: -0.160829, lng: -78.387476 } },
  { holeNumber: 4, tee: { lat: -0.160837, lng: -78.387783 }, green: { lat: -0.159324, lng: -78.388292 }, greenFront: { lat: -0.159491, lng: -78.388236 }, greenBack: { lat: -0.159238, lng: -78.388321 } },
  { holeNumber: 5, tee: { lat: -0.159133, lng: -78.388464 }, green: { lat: -0.15616, lng: -78.390106 }, greenFront: { lat: -0.156267, lng: -78.390052 }, greenBack: { lat: -0.15606, lng: -78.390156 } },
  { holeNumber: 6, tee: { lat: -0.155747, lng: -78.389925 }, green: { lat: -0.159787, lng: -78.387538 }, greenFront: { lat: -0.15971, lng: -78.38758 }, greenBack: { lat: -0.15993, lng: -78.387459 } },
  { holeNumber: 7, tee: { lat: -0.159834, lng: -78.387122 }, green: { lat: -0.158399, lng: -78.386757 }, greenFront: { lat: -0.158539, lng: -78.386792 }, greenBack: { lat: -0.158273, lng: -78.386724 } },
  { holeNumber: 8, tee: { lat: -0.157883, lng: -78.386602 }, green: { lat: -0.160313, lng: -78.384517 }, greenFront: { lat: -0.160262, lng: -78.384604 }, greenBack: { lat: -0.160378, lng: -78.384408 } },
  { holeNumber: 9, tee: { lat: -0.16022, lng: -78.383611 }, green: { lat: -0.15706, lng: -78.384714 }, greenFront: { lat: -0.157193, lng: -78.384702 }, greenBack: { lat: -0.156976, lng: -78.384721 } },
  { holeNumber: 10, tee: { lat: -0.155333, lng: -78.384852 }, green: { lat: -0.152439, lng: -78.385365 }, greenFront: { lat: -0.152555, lng: -78.385327 }, greenBack: { lat: -0.152263, lng: -78.385423 } },
  { holeNumber: 11, tee: { lat: -0.152714, lng: -78.385531 }, green: { lat: -0.15135, lng: -78.386299 }, greenFront: { lat: -0.151429, lng: -78.386254 }, greenBack: { lat: -0.151295, lng: -78.386329 } },
  { holeNumber: 12, tee: { lat: -0.151305, lng: -78.386761 }, green: { lat: -0.155215, lng: -78.385248 }, greenFront: { lat: -0.155109, lng: -78.385271 }, greenBack: { lat: -0.155342, lng: -78.385219 } },
  { holeNumber: 13, tee: { lat: -0.155465, lng: -78.386232 }, green: { lat: -0.152651, lng: -78.38857 }, greenFront: { lat: -0.152763, lng: -78.388501 }, greenBack: { lat: -0.152557, lng: -78.388628 } },
  { holeNumber: 14, tee: { lat: -0.152853, lng: -78.388882 }, green: { lat: -0.154595, lng: -78.388124 }, greenFront: { lat: -0.154503, lng: -78.388164 }, greenBack: { lat: -0.15472, lng: -78.38807 } },
  { holeNumber: 15, tee: { lat: -0.154981, lng: -78.387426 }, green: { lat: -0.152906, lng: -78.391185 }, greenFront: { lat: -0.152945, lng: -78.391154 }, greenBack: { lat: -0.152816, lng: -78.391255 } },
  { holeNumber: 16, tee: { lat: -0.153254, lng: -78.391106 }, green: { lat: -0.155621, lng: -78.389482 }, greenFront: { lat: -0.155579, lng: -78.389569 }, greenBack: { lat: -0.155698, lng: -78.38932 } },
  { holeNumber: 17, tee: { lat: -0.155834, lng: -78.389731 }, green: { lat: -0.156838, lng: -78.388491 }, greenFront: { lat: -0.156787, lng: -78.388554 }, greenBack: { lat: -0.156902, lng: -78.388412 } },
  { holeNumber: 18, tee: { lat: -0.157635, lng: -78.388357 }, green: { lat: -0.15608, lng: -78.386287 }, greenFront: { lat: -0.156046, lng: -78.386414 }, greenBack: { lat: -0.156111, lng: -78.386172 } },
];

export const ARRAYANES_MAP_PRESET: CourseMapPreset = {
  id: "arrayanes",
  matchKeys: ["arrayanes"],
  center: { lat: -0.15604, lng: -78.38549 },
  holeMaps: ARRAYANES_HOLES,
  source: "GolfTraxx per-hole GPS + GolfCore traced greens + Esri check; medium-confidence holes 1, 3, 6, 9, 12, 15, 17 (17 tee length unconfirmed, 194 vs 154 yd on cards)",
};

export const COURSE_MAP_PRESETS: CourseMapPreset[] = [QUITO_TENIS_MAP_PRESET, ARRAYANES_MAP_PRESET];

export function courseMapPresetForName(name: string): CourseMapPreset | null {
  const n = normalizeName(name);
  return COURSE_MAP_PRESETS.find((p) => p.matchKeys.some((k) => n.includes(k))) ?? null;
}

export function presetHoleMap(name: string, holeNumber: number): HoleMap | undefined {
  const preset = courseMapPresetForName(name);
  const hole = preset?.holeMaps.find((h) => h.holeNumber === holeNumber);
  return hole ? { ...hole } : undefined;
}
