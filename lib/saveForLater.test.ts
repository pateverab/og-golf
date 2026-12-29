import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildBackup,
  readPreWhsBackup,
  resolveImportedActiveRound,
  snapshotPreWhsBackup,
  preserveActiveCourse,
  preserveActivePlayers,
  withActiveRound,
} from "./backup";
import {
  getActiveRound,
  hasStorageFailures,
  saveActiveRound,
  saveCourses,
  saveRounds,
  trackStorageWrite,
  type StoredActiveRound,
} from "./storage";
import type { Course, Player } from "./types";

const now = "2026-12-28T12:00:00.000Z";
const course: Course = {
  id: "c1",
  name: "Test course",
  location: "Quito",
  createdAt: now,
  holes: Array.from({ length: 18 }, (_, i) => ({ number: i + 1, par: 4 })),
};
const player: Player = { id: "p1", name: "Patricio Aguilar Branigan", handicap: 10, updatedAt: now };
const active: StoredActiveRound = {
  currentHole: 11,
  paused: true,
  round: {
    id: "r1",
    courseId: "c1",
    playerIds: ["p1"],
    scores: { p1: [{ holeNumber: 10, score: 5 }] },
    liveStrokes: { p1: { 11: 1 } },
    shotLog: { p1: [{ holeNumber: 11, stroke: 1, lie: "tee" }] },
    startTime: now,
    roundLength: 18,
    nineSide: "front",
    startingHole: 10,
    tee: { teeId: "t1", name: "White", color: "#ffffff", gender: "men", rating: 70, slope: 120, par: 72 },
  },
};

let data: Map<string, string>;
beforeEach(() => {
  data = new Map();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { data.set(key, String(value)); },
      removeItem: (key: string) => { data.delete(key); },
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const trip = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

describe("backups with an in-progress round", () => {
  it("round-trips the complete active round and restores it as paused", () => {
    expect(saveActiveRound(active)).toBe(true);
    const backup = trip(withActiveRound(buildBackup([course], [player], []), getActiveRound()));
    data.clear();
    const result = resolveImportedActiveRound(backup.activeRound, null, backup.courses);
    expect(result.action).toBe("restore");
    expect(result.restore).toEqual(active);
    expect(saveActiveRound(result.restore!)).toBe(true);
    expect(getActiveRound()).toEqual(active);
  });

  it("includes the active round in the automatic pre-WHS backup", () => {
    saveActiveRound(active);
    snapshotPreWhsBackup([course], [player], []);
    expect(readPreWhsBackup()?.activeRound).toEqual(active);
    // The original pre-update snapshot is never replaced later.
    data.delete("golf_active_round");
    snapshotPreWhsBackup([course], [player], []);
    expect(readPreWhsBackup()?.activeRound).toEqual(active);
  });

  it("takes a pre-WHS snapshot when only an active round exists", () => {
    saveActiveRound(active);
    snapshotPreWhsBackup([], [], []);
    expect(readPreWhsBackup()?.activeRound).toEqual(active);
  });

  it("keeps the current round instead of overwriting it with a backup", () => {
    const current = trip(active);
    current.round.liveStrokes = { p1: { 11: 3 } };
    const result = resolveImportedActiveRound(trip(active), current, [course]);
    expect(result.action).toBe("keep");
    expect(result.restore).toBeNull();
    expect(result.message).toContain("kept");

    const other = trip(active);
    other.round.id = "another-round";
    expect(resolveImportedActiveRound(other, current, [course]).action).toBe("keep");
    expect(current.round.liveStrokes).toEqual({ p1: { 11: 3 } });
  });

  it("preserves the course and players needed by a retained round", () => {
    expect(preserveActiveCourse([], [course], active.round)).toEqual([course]);
    expect(preserveActivePlayers([], [player], active.round)).toEqual([player]);
    expect(preserveActiveCourse([], [course], null)).toEqual([]);
  });

  it("accepts old backups and exports without an active round", () => {
    const old = trip(buildBackup([course], [player], []));
    expect("activeRound" in old).toBe(false);
    expect(withActiveRound(old, null)).toBe(old);
    expect(resolveImportedActiveRound(old.activeRound, null, [course]).action).toBe("none");
    expect(resolveImportedActiveRound(old.activeRound, active, [course]).action).toBe("none");
  });

  it("rejects malformed active rounds and skips rounds whose course is missing", () => {
    expect(() => resolveImportedActiveRound({ round: {} }, null, [course])).toThrow();
    expect(() => resolveImportedActiveRound("bad", null, [course])).toThrow();
    expect(resolveImportedActiveRound(trip(active), null, []).action).toBe("skip");
  });
});

describe("failed localStorage writes", () => {
  it("raises the failed-save flag when setItem throws and clears it per recovered area", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const original = window.localStorage.setItem;
    window.localStorage.setItem = () => { throw new DOMException("Quota exceeded", "QuotaExceededError"); };

    let failures = trackStorageWrite({}, "activeRound", saveActiveRound(active));
    failures = trackStorageWrite(failures, "rounds", saveRounds([]));
    expect(hasStorageFailures(failures)).toBe(true);

    window.localStorage.setItem = original;
    failures = trackStorageWrite(failures, "courses", saveCourses([course]));
    failures = trackStorageWrite(failures, "activeRound", saveActiveRound(active));
    expect(hasStorageFailures(failures)).toBe(true);
    failures = trackStorageWrite(failures, "rounds", saveRounds([]));
    expect(hasStorageFailures(failures)).toBe(false);
  });
});
