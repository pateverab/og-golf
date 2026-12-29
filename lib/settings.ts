import type { ScoringMode } from "./types";

export const SCORING_MODE_KEY = "og-golf-scoring-mode";

export function isScoringMode(value: unknown): value is ScoringMode {
  return value === "fast" || value === "detailed";
}

/** Last mode chosen at round setup. Fast is the default. */
export function readStoredScoringMode(): ScoringMode {
  if (typeof window === "undefined") return "fast";
  try {
    const raw = window.localStorage.getItem(SCORING_MODE_KEY);
    return isScoringMode(raw) ? raw : "fast";
  } catch {
    return "fast";
  }
}

export function writeStoredScoringMode(mode: ScoringMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SCORING_MODE_KEY, mode);
  } catch {
    // ignore
  }
}
