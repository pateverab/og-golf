import type { Course, Player, Round } from "./types";
import { getActiveRound, type StoredActiveRound } from "./storage";

/**
 * One-time safety copy taken on the first launch of the WHS-style version,
 * BEFORE course migration or index recalculation writes anything. It lives in
 * localStorage (works offline, in Safari and the installed PWA, no prompt
 * needed), and Home offers it once as a downloadable JSON backup.
 */
export const PRE_WHS_BACKUP_KEY = "og-golf-pre-whs-backup";
export const PRE_WHS_BACKUP_DONE_KEY = "og-golf-pre-whs-backup-done";

export interface BackupFile {
  courses: Course[];
  players: Player[];
  rounds: Round[];
  exportDate: string;
  version: string;
  note?: string;
  /** In-progress round (golf_active_round). Absent in older backups. */
  activeRound?: StoredActiveRound;
}

export function buildBackup(courses: Course[], players: Player[], rounds: Round[], note?: string): BackupFile {
  return { courses, players, rounds, exportDate: new Date().toISOString(), version: "1.0", ...(note ? { note } : {}) };
}

/** True when the snapshot should be taken: there is data and no snapshot yet. */
export function shouldSnapshot(existing: string | null, courses: unknown[], players: unknown[], rounds: unknown[]): boolean {
  return existing === null && courses.length + players.length + rounds.length > 0;
}

/** Take the snapshot if needed. Never throws (a full storage just skips it). */
export function snapshotPreWhsBackup(courses: Course[], players: Player[], rounds: Round[], activeRound?: StoredActiveRound | null): void {
  if (typeof window === "undefined") return;
  try {
    const existing = window.localStorage.getItem(PRE_WHS_BACKUP_KEY);
    const active = activeRound === undefined ? getActiveRound() : activeRound;
    const hasActive = Boolean(active?.round);
    if (!shouldSnapshot(existing, courses, players, rounds) && !(existing === null && hasActive)) return;
    window.localStorage.setItem(
      PRE_WHS_BACKUP_KEY,
      JSON.stringify(
        withActiveRound(
          buildBackup(courses, players, rounds, "Automatic copy taken before the WHS-style OG Index update"),
          hasActive ? active : null
        )
      )
    );
  } catch {
    // ignore
  }
}

export function readPreWhsBackup(): BackupFile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PRE_WHS_BACKUP_KEY);
    return raw ? (JSON.parse(raw) as BackupFile) : null;
  } catch {
    return null;
  }
}

export function preWhsBackupPending(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(PRE_WHS_BACKUP_KEY) !== null && window.localStorage.getItem(PRE_WHS_BACKUP_DONE_KEY) === null;
  } catch {
    return false;
  }
}

export function markPreWhsBackupDone(): void {
  try {
    window.localStorage.setItem(PRE_WHS_BACKUP_DONE_KEY, new Date().toISOString());
  } catch {
    // ignore
  }
}


export function withActiveRound(backup: BackupFile, activeRound: StoredActiveRound | null): BackupFile {
  return activeRound ? { ...backup, activeRound } : backup;
}

function isObject(v: unknown): v is Record<string, any> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Validate an in-progress round read from a backup before rendering it. */
export function isStoredActiveRound(v: unknown): v is StoredActiveRound {
  if (!isObject(v) || !isObject(v.round)) return false;
  const r = v.round;
  if (!Number.isInteger(v.currentHole) || v.currentHole < 1 || v.currentHole > 18) return false;
  if (v.paused !== undefined && typeof v.paused !== "boolean") return false;
  if (typeof r.id !== "string" || !r.id || typeof r.courseId !== "string" || typeof r.startTime !== "string") return false;
  if (!Array.isArray(r.playerIds) || !r.playerIds.every((p: unknown) => typeof p === "string")) return false;
  if (!isObject(r.scores)) return false;
  if (!Object.values(r.scores).every(
    (list) => Array.isArray(list) && list.every((s) => isObject(s) && typeof s.holeNumber === "number" && typeof s.score === "number")
  )) return false;
  if (r.liveStrokes !== undefined) {
    if (!isObject(r.liveStrokes) || !Object.values(r.liveStrokes).every(
      (holes) => isObject(holes) && Object.values(holes).every((n) => typeof n === "number")
    )) return false;
  }
  if (r.shotLog !== undefined) {
    if (!isObject(r.shotLog) || !Object.values(r.shotLog).every(
      (shots) => Array.isArray(shots) && shots.every((s) => isObject(s) && typeof s.holeNumber === "number" && typeof s.stroke === "number")
    )) return false;
  }
  if (r.tee !== undefined && !isObject(r.tee)) return false;
  if (r.scoringMode !== undefined && r.scoringMode !== "fast" && r.scoringMode !== "detailed") return false;
  if (r.holeDetails !== undefined) {
    if (!isObject(r.holeDetails) || !Object.values(r.holeDetails).every(
      (list) => Array.isArray(list) && list.every((d) => isObject(d) && typeof d.holeNumber === "number")
    )) return false;
  }
  if (r.fastDrafts !== undefined) {
    if (!isObject(r.fastDrafts) || !Object.values(r.fastDrafts).every((holes) => isObject(holes))) return false;
  }
  return true;
}

export type ImportActiveResult =
  | { action: "none"; restore: null; message?: undefined }
  | { action: "restore"; restore: StoredActiveRound; message: string }
  | { action: "keep" | "skip"; restore: null; message?: string };

/**
 * The active round currently on the phone always wins, so an import can never
 * replace newer progress. Otherwise restore the backup's round as paused.
 * Backups without an active round (older backups included) change nothing.
 */
export function resolveImportedActiveRound(
  incoming: unknown,
  current: StoredActiveRound | null,
  courses: Course[]
): ImportActiveResult {
  if (incoming === undefined || incoming === null) return { action: "none", restore: null };
  if (!isStoredActiveRound(incoming)) throw new Error("Invalid in-progress round in backup");
  if (current) {
    if (
      JSON.stringify(current.round) === JSON.stringify(incoming.round) &&
      current.currentHole === incoming.currentHole
    ) {
      return { action: "keep", restore: null };
    }
    return {
      action: "keep",
      restore: null,
      message: "Your current in-progress round was kept. The different in-progress round in the backup was not restored.",
    };
  }
  const course = courses.find((c) => c.id === incoming.round.courseId);
  if (!course || !Array.isArray(course.holes) || !course.holes.some((h) => h.number === incoming.currentHole)) {
    return {
      action: "skip",
      restore: null,
      message: "The backup's in-progress round was not restored because its course or hole is missing.",
    };
  }
  return {
    action: "restore",
    restore: { round: incoming.round, currentHole: incoming.currentHole, paused: true },
    message: "Your in-progress round was restored. Tap Resume to keep playing.",
  };
}

/** Keep a retained in-progress round playable if the imported backup lacks its course. */
export function preserveActiveCourse(imported: Course[], current: Course[], active: StoredActiveRound["round"] | null): Course[] {
  if (!active || !Array.isArray(imported) || imported.some((c) => c.id === active.courseId)) return imported;
  const needed = current.find((c) => c.id === active.courseId);
  return needed ? [...imported, needed] : imported;
}

export function preserveActivePlayers(imported: Player[], current: Player[], active: StoredActiveRound["round"] | null): Player[] {
  if (!active || !Array.isArray(imported)) return imported;
  const missing = current.filter((p) => active.playerIds.includes(p.id) && !imported.some((i) => i.id === p.id));
  return missing.length ? [...imported, ...missing] : imported;
}

/**
 * Save a JSON file from a tap. On iOS (Safari or Home Screen app) the share
 * sheet with a file is the reliable way to "Save to Files"; elsewhere a Blob
 * download link is used. Must be called from a user gesture.
 */
export async function saveJsonFile(name: string, data: unknown): Promise<"shared" | "downloaded" | "cancelled"> {
  const text = JSON.stringify(data, null, 2);
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  try {
    const file = new File([text], name, { type: "application/json" });
    if (nav.canShare && nav.share && nav.canShare({ files: [file] })) {
      await nav.share({ files: [file], title: name });
      return "shared";
    }
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return "cancelled";
    // fall through to download
  }
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
