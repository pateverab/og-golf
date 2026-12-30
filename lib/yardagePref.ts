/** Opt-in flag: location is requested only after the golfer taps Enable yardages. */
export const YARDAGE_OPT_IN_KEY = "og-golf-yardage-opt-in";

export function readYardageOptIn(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(YARDAGE_OPT_IN_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeYardageOptIn(on: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (on) window.localStorage.setItem(YARDAGE_OPT_IN_KEY, "1");
    else window.localStorage.removeItem(YARDAGE_OPT_IN_KEY);
  } catch {
    // ignore
  }
}
