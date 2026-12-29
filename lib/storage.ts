import { ActiveRound, Course, Player, Round } from "./types";

const STORAGE_KEYS = {
  COURSES: "golf_courses",
  PLAYERS: "golf_players",
  ROUNDS: "golf_rounds",
  ACTIVE_ROUND: "golf_active_round",
} as const;

/** Persisted shape for the in-progress round (survives refresh / Safari kill). */
export interface StoredActiveRound {
  round: ActiveRound;
  currentHole: number;
  /**
   * True only after an explicit "Save and continue later": the app opens on
   * Home with the resume banner instead of the hole screen. A plain refresh /
   * relaunch mid-round (flag absent) lands straight back on the hole.
   */
  paused?: boolean;
}

// Safe localStorage helpers with proper error handling and typing

function safeGet<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const item = window.localStorage.getItem(key);
    if (!item) return fallback;
    const parsed = JSON.parse(item);
    return parsed as T;
  } catch (error) {
    console.warn(`Failed to read localStorage key "${key}":`, error);
    return fallback;
  }
}

function safeSet<T>(key: string, value: T): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn(`Failed to write localStorage key "${key}":`, error);
    return false;
  }
}

function safeRemove(key: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch (error) {
    console.warn(`Failed to remove localStorage key "${key}":`, error);
    return false;
  }
}

// Courses
export function getCourses(): Course[] {
  return safeGet<Course[]>(STORAGE_KEYS.COURSES, []);
}

export function saveCourses(courses: Course[]): boolean {
  return safeSet(STORAGE_KEYS.COURSES, courses);
}

// Players
export function getPlayers(): Player[] {
  return safeGet<Player[]>(STORAGE_KEYS.PLAYERS, []);
}

export function savePlayers(players: Player[]): boolean {
  return safeSet(STORAGE_KEYS.PLAYERS, players);
}

// Rounds
export function getRounds(): Round[] {
  return safeGet<Round[]>(STORAGE_KEYS.ROUNDS, []);
}

export function saveRounds(rounds: Round[]): boolean {
  return safeSet(STORAGE_KEYS.ROUNDS, rounds);
}

// Active (in-progress) round
export function getActiveRound(): StoredActiveRound | null {
  return safeGet<StoredActiveRound | null>(STORAGE_KEYS.ACTIVE_ROUND, null);
}

export function saveActiveRound(data: StoredActiveRound): boolean {
  return safeSet(STORAGE_KEYS.ACTIVE_ROUND, data);
}

export function clearActiveRound(): boolean {
  return safeRemove(STORAGE_KEYS.ACTIVE_ROUND);
}


export type StorageArea = "courses" | "players" | "rounds" | "activeRound";
export type StorageFailures = Partial<Record<StorageArea, true>>;

/** Track each area separately: saving one area must not hide a failure in another. */
export function trackStorageWrite(prev: StorageFailures, area: StorageArea, ok: boolean): StorageFailures {
  if (ok) {
    if (!prev[area]) return prev;
    const next = { ...prev };
    delete next[area];
    return next;
  }
  return prev[area] ? prev : { ...prev, [area]: true };
}

export function hasStorageFailures(failures: StorageFailures): boolean {
  return Object.keys(failures).length > 0;
}

// Clear all data (useful for testing / reset)
export function clearAllData(): void {
  if (typeof window === "undefined") return;
  Object.values(STORAGE_KEYS).forEach((key) => {
    try {
      window.localStorage.removeItem(key);
    } catch (e) {
      // ignore
    }
  });
}
